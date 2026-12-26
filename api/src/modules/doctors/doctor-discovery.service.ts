import { ObjectId } from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import { buildExactCaseInsensitiveRegex, escapeRegex } from "../../lib/case-insensitive-regex.js";
import { APPOINTMENTS_COLLECTION } from "../appointments/appointment.repository.js";
import { REVIEWS_COLLECTION } from "../reviews/review.repository.js";
import { USERS_COLLECTION } from "../users/users.repository.js";
import { SLOTS_COLLECTION } from "../slots/slot.repository.js";
import { findConditionBySlug } from "../taxonomy/taxonomy.repository.js";
import type { ConsultationMode } from "../doctor-verification/doctor-verification.types.js";

export type PublicDoctorCard = {
  id: string;
  name: string;
  professionalName: string;
  specialty: string;
  city: string | null;
  clinicAffiliation: string | null;
  modes: ConsultationMode[];
  badgeStatus: "Granted" | "NotGranted";
  averageRating: number | null;
  reviewCount: number;
  lowestOpenSlotFeeMinor: number | null;
  demo: boolean;
};

export type DoctorDiscoveryResult = {
  doctors: PublicDoctorCard[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  filtersApplied: Record<string, string | number | undefined>;
  includesDemoData: boolean;
};

export type PublicMetrics = {
  totalDoctors: number;
  totalPatients: number;
  totalAppointments: number;
  totalCompletedConsultations: number;
  averageRating: number | null;
  includesDemoData: boolean;
};

type DoctorDoc = {
  _id: ObjectId;
  name: string;
  demo?: boolean;
  doctorApplication?: {
    status?: string;
    details?: {
      professionalName?: string;
      specialtyOrDepartment?: string;
      city?: string | null;
      clinicAffiliation?: string | null;
      modes?: ConsultationMode[];
    };
  };
  verificationBadge?: { status?: "Granted" | "NotGranted" };
};

const ELIGIBLE_DOCTOR_MATCH = {
  role: "DOCTOR",
  accountStatus: "Active",
  "doctorApplication.status": "Approved",
} as const;

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "string" && value.trim() ? Number(value) : typeof value === "number" ? value : NaN;
  if (!Number.isInteger(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeString(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function parseMode(value: unknown): ConsultationMode | undefined {
  return value === "In-Person" || value === "Online" ? value : undefined;
}

function parseSort(value: unknown): "rating" | "fee_low" | "fee_high" | "name" {
  return value === "fee_low" || value === "fee_high" || value === "name" ? value : "rating";
}

async function getRatingStats(doctorIds: ObjectId[]): Promise<Map<string, { averageRating: number; reviewCount: number }>> {
  if (doctorIds.length === 0) return new Map();
  const db = await getDatabase();
  const rows = await db.collection(REVIEWS_COLLECTION).aggregate([
    { $match: { doctorId: { $in: doctorIds } } },
    { $group: { _id: "$doctorId", averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
  ]).toArray();
  const map = new Map<string, { averageRating: number; reviewCount: number }>();
  for (const row of rows as Array<{ _id: ObjectId; averageRating: number; reviewCount: number }>) {
    map.set(row._id.toHexString(), { averageRating: Number(row.averageRating.toFixed(2)), reviewCount: row.reviewCount });
  }
  return map;
}

async function getLowestOpenSlotFees(doctorIds: ObjectId[]): Promise<Map<string, number>> {
  if (doctorIds.length === 0) return new Map();
  const db = await getDatabase();
  const rows = await db.collection(SLOTS_COLLECTION).aggregate([
    { $match: { doctorId: { $in: doctorIds }, status: "available" } },
    { $group: { _id: "$doctorId", lowestOpenSlotFeeMinor: { $min: "$feeMinor" } } },
  ]).toArray();
  const map = new Map<string, number>();
  for (const row of rows as Array<{ _id: ObjectId; lowestOpenSlotFeeMinor: number }>) {
    map.set(row._id.toHexString(), row.lowestOpenSlotFeeMinor);
  }
  return map;
}

async function getGlobalAverageRating(): Promise<number> {
  const db = await getDatabase();
  const rows = await db.collection(REVIEWS_COLLECTION).aggregate([
    { $group: { _id: null, avg: { $avg: "$rating" } } },
  ]).toArray();
  const avg = (rows[0] as { avg?: number } | undefined)?.avg;
  return typeof avg === "number" ? avg : 0;
}

function toCard(doc: DoctorDoc, ratings: Map<string, { averageRating: number; reviewCount: number }>, fees: Map<string, number>): PublicDoctorCard {
  const details = doc.doctorApplication?.details;
  const rating = ratings.get(doc._id.toHexString());
  return {
    id: doc._id.toHexString(),
    name: doc.name,
    professionalName: details?.professionalName?.trim() || doc.name,
    specialty: details?.specialtyOrDepartment?.trim() || "General Medicine",
    city: details?.city ?? null,
    clinicAffiliation: details?.clinicAffiliation ?? null,
    modes: details?.modes ?? [],
    badgeStatus: doc.verificationBadge?.status === "Granted" ? "Granted" : "NotGranted",
    averageRating: rating?.averageRating ?? null,
    reviewCount: rating?.reviewCount ?? 0,
    lowestOpenSlotFeeMinor: fees.get(doc._id.toHexString()) ?? null,
    demo: doc.demo === true,
  };
}

export async function searchDoctors(query: Record<string, unknown>): Promise<DoctorDiscoveryResult> {
  const page = clampInt(query.page, 1, 1, 1000);
  const limit = clampInt(query.limit, 12, 1, 24);
  const skip = (page - 1) * limit;
  const name = normalizeString(query.name) ?? normalizeString(query.q);
  const department = normalizeString(query.department);
  const condition = normalizeString(query.condition);
  const city = normalizeString(query.city);
  const mode = parseMode(normalizeString(query.mode));
  const minFee = normalizeString(query.minFee);
  const maxFee = normalizeString(query.maxFee);
  const sort = parseSort(normalizeString(query.sort));

  const db = await getDatabase();
  const match: Record<string, unknown> = { ...ELIGIBLE_DOCTOR_MATCH };

  if (name) {
    match.$or = [
      { name: { $regex: escapeRegex(name), $options: "i" } },
      { "doctorApplication.details.professionalName": { $regex: escapeRegex(name), $options: "i" } },
    ];
  }

  let departmentName = department;
  if (!departmentName && condition) {
    const conditionDoc = await findConditionBySlug(condition.toLowerCase()) ?? await db.collection("conditions").findOne({ name: buildExactCaseInsensitiveRegex(condition) });
    if (conditionDoc?.departmentId) {
      const dep = await db.collection("departments").findOne({ _id: conditionDoc.departmentId });
      if (dep && typeof dep.name === "string") departmentName = dep.name;
    } else {
      departmentName = condition;
    }
  }

  if (departmentName) {
    match["doctorApplication.details.specialtyOrDepartment"] = buildExactCaseInsensitiveRegex(departmentName);
  }
  if (city) {
    match["doctorApplication.details.city"] = { $regex: escapeRegex(city), $options: "i" };
  }
  // mode filter is applied via open future slot lookup below (requires an open future slot with that mode)

  const minFeeMinor = minFee !== undefined && minFee !== "" && Number.isFinite(Number(minFee)) ? Math.round(Number(minFee) * 100) : undefined;
  const maxFeeMinor = maxFee !== undefined && maxFee !== "" && Number.isFinite(Number(maxFee)) ? Math.round(Number(maxFee) * 100) : undefined;

  const feeMatch: Record<string, unknown> = {};
  if (minFeeMinor !== undefined) feeMatch.$gte = minFeeMinor;
  if (maxFeeMinor !== undefined) feeMatch.$lte = maxFeeMinor;

  const now = new Date();
  const slotMatchClauses: Record<string, unknown>[] = [
    { $eq: ["$$doctorId", "$doctorId"] },
    { $eq: ["$status", "available"] },
    { $gt: ["$startAt", now] },
  ];
  if (mode) {
    slotMatchClauses.push({ $eq: ["$mode", mode] });
  }

  const sortStage: Record<string, 1 | -1> =
    sort === "fee_low"
      ? { hasOpenSlot: -1, lowestOpenSlotFeeMinor: 1, _id: 1 }
      : sort === "fee_high"
        ? { hasOpenSlot: -1, lowestOpenSlotFeeMinor: -1, _id: 1 }
        : sort === "name"
          ? { sortName: 1, _id: 1 }
          : { averageRating: -1, reviewCount: -1, _id: 1 };

  const pipeline: Record<string, unknown>[] = [
    { $match: match },
    {
      $lookup: {
        from: SLOTS_COLLECTION,
        let: { doctorId: "$_id" },
        pipeline: [
          { $match: { $expr: { $and: slotMatchClauses } } },
          { $group: { _id: "$doctorId", lowestOpenSlotFeeMinor: { $min: "$feeMinor" } } },
        ],
        as: "feeStats",
      },
    },
    {
      $lookup: {
        from: REVIEWS_COLLECTION,
        let: { doctorId: "$_id" },
        pipeline: [
          { $match: { $expr: { $eq: ["$$doctorId", "$doctorId"] } } },
          { $group: { _id: "$doctorId", averageRating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } },
        ],
        as: "ratingStats",
      },
    },
    {
      $addFields: {
        lowestOpenSlotFeeMinor: { $ifNull: [{ $arrayElemAt: ["$feeStats.lowestOpenSlotFeeMinor", 0] }, null] },
        hasOpenSlot: { $gt: [{ $size: "$feeStats" }, 0] },
        averageRating: { $ifNull: [{ $arrayElemAt: ["$ratingStats.averageRating", 0] }, null] },
        reviewCount: { $ifNull: [{ $arrayElemAt: ["$ratingStats.reviewCount", 0] }, 0] },
        sortName: { $toLower: { $ifNull: ["$doctorApplication.details.professionalName", "$name"] } },
      },
    },
    ...(mode ? [{ $match: { hasOpenSlot: true } }] : []),
    ...(Object.keys(feeMatch).length > 0 ? [{ $match: { lowestOpenSlotFeeMinor: feeMatch } }] : []),
    { $sort: sortStage },
    {
      // Server-side pagination uses MongoDB $skip/$limit aggregation operators
      // (pipeline equivalent of .skip() and .limit()) after filtering/sorting.
      $facet: {
        data: [
          { $skip: skip },
          { $limit: limit },
          {
            $project: {
              _id: 1,
              name: 1,
              demo: 1,
              "doctorApplication.details.professionalName": 1,
              "doctorApplication.details.specialtyOrDepartment": 1,
              "doctorApplication.details.city": 1,
              "doctorApplication.details.clinicAffiliation": 1,
              "doctorApplication.details.modes": 1,
              "verificationBadge.status": 1,
              lowestOpenSlotFeeMinor: 1,
              averageRating: 1,
              reviewCount: 1,
            },
          },
        ],
        totalCount: [{ $count: "total" }],
      },
    },
  ];

  const [result] = await db.collection(USERS_COLLECTION).aggregate(pipeline).toArray() as Array<{
    data?: Array<Record<string, unknown>>;
    totalCount?: Array<{ total?: number }>;
  }>;

  const rows = (result?.data ?? []) as Array<DoctorDoc & { lowestOpenSlotFeeMinor?: number | null; averageRating?: number | null; reviewCount?: number; demo?: boolean }>;
  const total = Number(result?.totalCount?.[0]?.total ?? 0);

  const doctors: PublicDoctorCard[] = rows.map((doc) => {
    const details = doc.doctorApplication?.details;
    return {
      id: doc._id.toHexString(),
      name: String(doc.name ?? ""),
      professionalName: String(details?.professionalName?.trim() || doc.name || ""),
      specialty: String(details?.specialtyOrDepartment?.trim() || "General Medicine"),
      city: (details?.city as string | null | undefined) ?? null,
      clinicAffiliation: (details?.clinicAffiliation as string | null | undefined) ?? null,
      modes: (details?.modes as ConsultationMode[] | undefined) ?? [],
      badgeStatus: doc.verificationBadge?.status === "Granted" ? "Granted" : "NotGranted",
      averageRating: typeof doc.averageRating === "number" ? Number(doc.averageRating.toFixed(2)) : null,
      reviewCount: Number(doc.reviewCount ?? 0),
      lowestOpenSlotFeeMinor: typeof doc.lowestOpenSlotFeeMinor === "number" ? doc.lowestOpenSlotFeeMinor : null,
      demo: doc.demo === true,
    };
  });

  const includesDemoData = rows.some((d) => d.demo === true);

  return {
    doctors,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    filtersApplied: { name, department: departmentName, condition, city, mode, minFee: minFeeMinor !== undefined ? minFeeMinor / 100 : undefined, maxFee: maxFeeMinor !== undefined ? maxFeeMinor / 100 : undefined, sort },
    includesDemoData,
  };
}

export type TopRatedResult = {
  doctors: Array<PublicDoctorCard & { bayesianScore: number }>;
  minimumReviewThreshold: number;
  includesDemoData: boolean;
};

export async function getTopRatedDoctors(limit = 6): Promise<TopRatedResult> {
  const safeLimit = Math.min(12, Math.max(1, Math.floor(limit)));
  const minimumReviewThreshold = 3;
  const db = await getDatabase();
  const docs = await db.collection(USERS_COLLECTION).find({ ...ELIGIBLE_DOCTOR_MATCH }).toArray() as DoctorDoc[];
  const ids = docs.map((d) => d._id);
  const [ratings, fees, globalAvg] = await Promise.all([getRatingStats(ids), getLowestOpenSlotFees(ids), getGlobalAverageRating()]);
  const C = globalAvg || 0;
  const m = minimumReviewThreshold;
  const ranked = docs
    .map((d) => {
      const card = toCard(d, ratings, fees);
      const v = card.reviewCount;
      const R = card.averageRating ?? 0;
      const bayesianScore = v === 0 ? 0 : (v / (v + m)) * R + (m / (v + m)) * C;
      return { ...card, bayesianScore: Number(bayesianScore.toFixed(4)) };
    })
    .filter((d) => d.reviewCount >= minimumReviewThreshold)
    .sort((a, b) => b.bayesianScore - a.bayesianScore || b.reviewCount - a.reviewCount || a.professionalName.localeCompare(b.professionalName))
    .slice(0, safeLimit);

  const demo = ranked.some((d) => docs.find((x) => x._id.toHexString() === d.id)?.demo === true);
  return { doctors: ranked, minimumReviewThreshold, includesDemoData: demo };
}

export async function getPublicMetrics(): Promise<PublicMetrics> {
  const db = await getDatabase();
  const [totalDoctors, totalPatients, totalAppointments, totalCompletedConsultations, ratingAgg, demoUser, demoAppointment, demoReview] = await Promise.all([
    db.collection(USERS_COLLECTION).countDocuments({ ...ELIGIBLE_DOCTOR_MATCH }),
    db.collection(USERS_COLLECTION).countDocuments({ role: "PATIENT" }),
    db.collection(APPOINTMENTS_COLLECTION).countDocuments({ status: { $ne: "Cancelled" } }),
    db.collection(APPOINTMENTS_COLLECTION).countDocuments({ status: "Completed" }),
    db.collection(REVIEWS_COLLECTION).aggregate([{ $group: { _id: null, avg: { $avg: "$rating" } } }]).toArray(),
    db.collection(USERS_COLLECTION).findOne({ demo: true }, { projection: { _id: 1 } }),
    db.collection(APPOINTMENTS_COLLECTION).findOne({ demo: true }, { projection: { _id: 1 } }),
    db.collection(REVIEWS_COLLECTION).findOne({ demo: true }, { projection: { _id: 1 } }),
  ]);
  const avg = (ratingAgg[0] as { avg?: number } | undefined)?.avg;
  return {
    totalDoctors,
    totalPatients,
    totalAppointments,
    totalCompletedConsultations,
    averageRating: typeof avg === "number" ? Number(avg.toFixed(2)) : null,
    includesDemoData: Boolean(demoUser || demoAppointment || demoReview),
  };
}

export type PublicTestimonial = {
  id: string;
  patientName: string;
  doctorName: string;
  doctorSpecialty: string;
  rating: number;
  comment: string;
  createdAt: string;
  demo: boolean;
};

export async function getPublicTestimonials(limit = 10): Promise<{ testimonials: PublicTestimonial[]; includesDemoData: boolean }> {
  const safeLimit = Math.min(20, Math.max(1, Math.floor(limit)));
  const db = await getDatabase();
  const reviews = await db.collection(REVIEWS_COLLECTION)
    .find({ comment: { $type: "string", $nin: [null, ""] } })
    .sort({ createdAt: -1 })
    .limit(safeLimit * 3)
    .toArray() as Array<{ _id: ObjectId; appointmentId: ObjectId; patientId: ObjectId; doctorId: ObjectId; rating: number; comment: string | null; createdAt: Date; demo?: boolean }>;

  const patientIds = [...new Set(reviews.map((r) => r.patientId.toHexString()))].map((id) => new ObjectId(id));
  const doctorIds = [...new Set(reviews.map((r) => r.doctorId.toHexString()))].map((id) => new ObjectId(id));
  const [patients, doctors] = await Promise.all([
    db.collection(USERS_COLLECTION).find({ _id: { $in: patientIds } }, { projection: { name: 1 } }).toArray() as Promise<Array<{ _id: ObjectId; name: string }>>,
    db.collection(USERS_COLLECTION).find({ _id: { $in: doctorIds } }, { projection: { name: 1, "doctorApplication.details.professionalName": 1, "doctorApplication.details.specialtyOrDepartment": 1 } }).toArray() as Promise<Array<{ _id: ObjectId; name: string; doctorApplication?: { details?: { professionalName?: string; specialtyOrDepartment?: string } } }>>,
  ]);
  const patientMap = new Map(patients.map((p) => [p._id.toHexString(), p.name]));
  const doctorMap = new Map(doctors.map((d) => [d._id.toHexString(), d]));

  const testimonials: PublicTestimonial[] = [];
  for (const review of reviews) {
    const comment = (review.comment ?? "").trim();
    if (!comment) continue;
    const doctor = doctorMap.get(review.doctorId.toHexString());
    testimonials.push({
      id: review._id.toHexString(),
      patientName: patientMap.get(review.patientId.toHexString()) ?? "Patient",
      doctorName: doctor?.doctorApplication?.details?.professionalName?.trim() || doctor?.name || "Doctor",
      doctorSpecialty: doctor?.doctorApplication?.details?.specialtyOrDepartment?.trim() || "Specialist",
      rating: review.rating,
      comment,
      createdAt: review.createdAt.toISOString(),
      demo: review.demo === true,
    });
    if (testimonials.length >= safeLimit) break;
  }

  return { testimonials, includesDemoData: testimonials.some((t) => t.demo) };
}
