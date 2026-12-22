import { ObjectId } from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import { APPOINTMENTS_COLLECTION } from "../appointments/appointment.repository.js";
import { REVIEWS_COLLECTION } from "../reviews/review.repository.js";
import { USERS_COLLECTION } from "../users/users.repository.js";
import { AppError } from "../../lib/http-error.js";
import type { AuthenticatedUser } from "../users/user.types.js";

export type DoctorAnalytics = {
  totalRevenueMinor: number;
  monthlyAppointmentVolume: Array<{ month: string; count: number }>;
  averagePatientRating: number | null;
  totalAppointmentCount: number;
  includesDemoData: boolean;
};

export type AdminAnalytics = {
  totalRevenueMinor: number;
  totalUsers: number;
  activeAppointments: number;
  topSpecialties: Array<{ specialty: string; count: number }>;
  includesDemoData: boolean;
};

const PAID_NON_CANCELLED_MATCH = {
  paymentStatus: "Paid",
  status: { $ne: "Cancelled" },
} as const;

export async function getDoctorAnalytics(viewer: AuthenticatedUser): Promise<DoctorAnalytics> {
  if (viewer.role !== "DOCTOR") {
    throw new AppError(403, "FORBIDDEN", "Only doctor accounts can view doctor analytics.");
  }

  const db = await getDatabase();
  const appointments = db.collection(APPOINTMENTS_COLLECTION);
  const reviews = db.collection(REVIEWS_COLLECTION);
  const doctorId = new ObjectId(viewer.id);

  const [summaryAgg, monthlyAgg, ratingAgg, demoAppointment, demoReview] = await Promise.all([
    appointments
      .aggregate([
        { $match: { doctorId, ...PAID_NON_CANCELLED_MATCH } },
        {
          $group: {
            _id: null,
            totalAppointmentCount: { $sum: 1 },
            totalRevenueMinor: { $sum: "$feeMinor" },
          },
        },
        { $project: { _id: 0, totalAppointmentCount: 1, totalRevenueMinor: 1 } },
      ])
      .toArray(),
    appointments
      .aggregate([
        { $match: { doctorId, ...PAID_NON_CANCELLED_MATCH } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$startAt", timezone: "Asia/Dhaka" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, month: "$_id", count: 1 } },
      ])
      .toArray(),
    reviews
      .aggregate([
        { $match: { doctorId } },
        { $group: { _id: null, averagePatientRating: { $avg: "$rating" } } },
        { $project: { _id: 0, averagePatientRating: 1 } },
      ])
      .toArray(),
    appointments.findOne({ doctorId, demo: true }, { projection: { _id: 1 } }),
    reviews.findOne({ doctorId, demo: true }, { projection: { _id: 1 } }),
  ]);

  const summary = summaryAgg[0] as { totalAppointmentCount?: unknown; totalRevenueMinor?: unknown } | undefined;
  const avg = (ratingAgg[0] as { averagePatientRating?: unknown } | undefined)?.averagePatientRating;

  return {
    totalRevenueMinor: Number(summary?.totalRevenueMinor ?? 0),
    monthlyAppointmentVolume: monthlyAgg.map((row) => {
      const r = row as { month?: unknown; count?: unknown };
      return { month: String(r.month ?? ""), count: Number(r.count ?? 0) };
    }),
    averagePatientRating: typeof avg === "number" ? Number(avg.toFixed(2)) : null,
    totalAppointmentCount: Number(summary?.totalAppointmentCount ?? 0),
    includesDemoData: Boolean(demoAppointment || demoReview),
  };
}

export async function getAdminAnalytics(viewer: AuthenticatedUser): Promise<AdminAnalytics> {
  if (viewer.role !== "ADMIN") {
    throw new AppError(403, "FORBIDDEN", "Only admin accounts can view admin analytics.");
  }

  const db = await getDatabase();
  const appointments = db.collection(APPOINTMENTS_COLLECTION);
  const users = db.collection(USERS_COLLECTION);

  const [revenueAgg, totalUsers, activeAppointments, topSpecialties, demoAppointment, demoUser] = await Promise.all([
    appointments
      .aggregate([
        { $match: { paymentStatus: "Paid", status: { $ne: "Cancelled" } } },
        { $group: { _id: null, totalRevenueMinor: { $sum: "$feeMinor" } } },
      ])
      .toArray(),
    users.countDocuments({}),
    appointments.countDocuments({ status: { $in: ["Confirmed", "In-Progress"] } }),
    appointments
      .aggregate([
        { $match: { status: { $ne: "Cancelled" } } },
        { $group: { _id: "$doctorSpecialtyOrDepartment", count: { $sum: 1 } } },
        { $sort: { count: -1, _id: 1 } },
        { $limit: 5 },
        { $project: { _id: 0, specialty: "$_id", count: 1 } },
      ])
      .toArray(),
    appointments.findOne({ demo: true }, { projection: { _id: 1 } }),
    users.findOne({ demo: true }, { projection: { _id: 1 } }),
  ]);

  const revenue = (revenueAgg[0] as { totalRevenueMinor?: unknown } | undefined)?.totalRevenueMinor;

  return {
    totalRevenueMinor: Number(revenue ?? 0),
    totalUsers,
    activeAppointments,
    topSpecialties: topSpecialties.map((row) => {
      const r = row as { specialty?: unknown; count?: unknown };
      return { specialty: String(r.specialty ?? "Unknown"), count: Number(r.count ?? 0) };
    }),
    includesDemoData: Boolean(demoAppointment || demoUser),
  };
}
