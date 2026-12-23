import "dotenv/config";

import { GridFSBucket, ObjectId } from "mongodb";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import { isDatabaseConfigured } from "../config/env.js";
import { ensureDatabaseIndexes } from "../db/indexes.js";
import { closeMongoConnection, getDatabase } from "../db/mongo.js";
import { hashPassword } from "../lib/password.js";
import { seedDefaultTaxonomy } from "../modules/taxonomy/taxonomy.service.js";

type DemoDoctor = {
  key: string;
  name: string;
  professionalName: string;
  department: string;
  bio: string;
  qualifications: string[];
  experience: string;
  licenseNumber: string;
  city: string;
  clinic: string;
  modes: Array<"In-Person" | "Online">;
  badgeGranted: boolean;
  fees: { inPerson: number; online: number };
};

type DemoPatient = { key: string; name: string; email: string };

const DEMO_DOCTORS: DemoDoctor[] = [
  { key: "rahman", name: "Dr. Farhana Rahman", professionalName: "Dr. Farhana Rahman", department: "Cardiology", bio: "Cardiology consultant focused on hypertension and preventive heart care. Demo profile.", qualifications: ["MBBS (Demo University)", "MD Cardiology (Demo)"], experience: "12 years of cardiology practice in outpatient and follow-up care (demo).", licenseNumber: "DEMO-BMDC-0001", city: "Dhaka", clinic: "Lakeside Demo Clinic", modes: ["In-Person", "Online"], badgeGranted: true, fees: { inPerson: 1800, online: 1200 } },
  { key: "karim", name: "Dr. Imran Karim", professionalName: "Dr. Imran Karim", department: "Cardiology", bio: "Cardiologist with interest in chest pain assessment and cardiac risk counseling. Demo profile.", qualifications: ["MBBS (Demo Medical College)", "FCPS Cardiology (Demo)"], experience: "9 years of clinical cardiology experience (demo).", licenseNumber: "DEMO-BMDC-0002", city: "Chattogram", clinic: "Riverbend Demo Clinic", modes: ["In-Person", "Online"], badgeGranted: false, fees: { inPerson: 1600, online: 1000 } },
  { key: "akter", name: "Dr. Nusrat Akter", professionalName: "Dr. Nusrat Akter", department: "Neurology", bio: "Neurology specialist supporting headache, neuropathy, and follow-up care. Demo profile.", qualifications: ["MBBS (Demo University)", "MD Neurology (Demo)"], experience: "10 years of neurology consultation experience (demo).", licenseNumber: "DEMO-BMDC-0003", city: "Sylhet", clinic: "Greenfield Demo Clinic", modes: ["In-Person", "Online"], badgeGranted: true, fees: { inPerson: 1700, online: 1100 } },
  { key: "hossain", name: "Dr. Tanvir Hossain", professionalName: "Dr. Tanvir Hossain", department: "Pediatrics", bio: "Pediatrician focused on child wellness, fever care, and growth follow-up. Demo profile.", qualifications: ["MBBS (Demo Medical College)", "DCH Pediatrics (Demo)"], experience: "8 years of pediatric practice (demo).", licenseNumber: "DEMO-BMDC-0004", city: "Rajshahi", clinic: "Sunrise Demo Clinic", modes: ["In-Person", "Online"], badgeGranted: true, fees: { inPerson: 1200, online: 800 } },
  { key: "sultana", name: "Dr. Maliha Sultana", professionalName: "Dr. Maliha Sultana", department: "Dermatology", bio: "Dermatologist helping with skin, hair, and common allergy concerns. Demo profile.", qualifications: ["MBBS (Demo University)", "DDV Dermatology (Demo)"], experience: "7 years of dermatology consultation experience (demo).", licenseNumber: "DEMO-BMDC-0005", city: "Khulna", clinic: "Hillview Demo Clinic", modes: ["In-Person", "Online"], badgeGranted: false, fees: { inPerson: 1400, online: 900 } },
  { key: "islam", name: "Dr. Saif Islam", professionalName: "Dr. Saif Islam", department: "Orthopedics", bio: "Orthopedic doctor supporting joint pain, injury follow-up, and mobility care. Demo profile.", qualifications: ["MBBS (Demo Medical College)", "MS Orthopedics (Demo)"], experience: "11 years of orthopedic practice (demo).", licenseNumber: "DEMO-BMDC-0006", city: "Dhaka", clinic: "Lakeside Demo Clinic", modes: ["In-Person", "Online"], badgeGranted: true, fees: { inPerson: 1500, online: 1000 } },
  { key: "chowdhury", name: "Dr. Sabrina Chowdhury", professionalName: "Dr. Sabrina Chowdhury", department: "General Medicine", bio: "General physician for common illnesses, chronic condition follow-up, and preventive advice. Demo profile.", qualifications: ["MBBS (Demo University)", "FCGP General Medicine (Demo)"], experience: "13 years of general medicine practice (demo).", licenseNumber: "DEMO-BMDC-0007", city: "Chattogram", clinic: "Riverbend Demo Clinic", modes: ["In-Person", "Online"], badgeGranted: true, fees: { inPerson: 1000, online: 700 } },
  { key: "ahmed", name: "Dr. Mahir Ahmed", professionalName: "Dr. Mahir Ahmed", department: "General Medicine", bio: "General medicine doctor for adult primary care and routine checkups. Demo profile.", qualifications: ["MBBS (Demo Medical College)", "MPH (Demo)"], experience: "6 years of primary care experience (demo).", licenseNumber: "DEMO-BMDC-0008", city: "Sylhet", clinic: "Greenfield Demo Clinic", modes: ["In-Person", "Online"], badgeGranted: false, fees: { inPerson: 900, online: 600 } },
];

const DEMO_PATIENTS: DemoPatient[] = [
  { key: "p1", name: "Amina Begum (Demo)", email: "demo.patient.1@caresync.demo" },
  { key: "p2", name: "Rafiq Hasan (Demo)", email: "demo.patient.2@caresync.demo" },
  { key: "p3", name: "Nadia Islam (Demo)", email: "demo.patient.3@caresync.demo" },
  { key: "p4", name: "Shamim Hossain (Demo)", email: "demo.patient.4@caresync.demo" },
  { key: "p5", name: "Tahmina Akter (Demo)", email: "demo.patient.5@caresync.demo" },
  { key: "p6", name: "Jahidul Alam (Demo)", email: "demo.patient.6@caresync.demo" },
];

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

function slugEmail(key: string): string {
  return `demo.doctor.${key}@caresync.demo`;
}

function asUtc(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+06:00`);
}

function nextDateStrings(count: number): string[] {
  const out: string[] = [];
  const base = new Date();
  base.setUTCHours(0, 0, 0, 0);
  for (let i = 1; i <= 30 && out.length < count; i++) {
    const d = new Date(base.getTime() + i * 24 * 60 * 60 * 1000);
    const day = d.getUTCDay();
    if (day === 5) continue; // skip Friday for variety
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

async function makeDemoPdf(doctor: DemoDoctor): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  page.drawText("DEMO LICENSE DOCUMENT - NOT A REAL LICENSE", { x: 50, y: 780, size: 16, font: bold, color: rgb(0.7, 0.1, 0.1) });
  const lines = [
    `Doctor (demo): ${doctor.professionalName}`,
    `Department: ${doctor.department}`,
    `License number (fake): ${doctor.licenseNumber}`,
    `City: ${doctor.city}`,
    `Clinic (demo): ${doctor.clinic}`,
    "",
    "This document is generated demo data for CareSync testing only.",
    "It is not a real medical license and must not be treated as real.",
  ];
  let y = 730;
  for (const line of lines) {
    page.drawText(line, { x: 50, y, size: 12, font });
    y -= 24;
  }
  return Buffer.from(await pdf.save());
}

async function upsertUserByEmail(db: Awaited<ReturnType<typeof getDatabase>>, email: string, doc: Record<string, unknown>) {
  const users = db.collection("users");
  const existing = await users.findOne({ email });
  if (existing) {
    await users.updateOne({ _id: existing._id }, { $set: { ...doc, updatedAt: new Date() } });
    return existing._id;
  }
  const result = await users.insertOne({ _id: new ObjectId(), email, ...doc });
  return result.insertedId;
}

async function seedDemo(): Promise<void> {
  if (!isDatabaseConfigured()) throw new Error("MONGODB_URI is not configured.");
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED_IN_PRODUCTION !== "true") {
    throw new Error("Refusing to seed demo data in production without ALLOW_DEMO_SEED_IN_PRODUCTION=true.");
  }
  if (process.env.DEMO_SEED_CONFIRM !== "true") {
    throw new Error("Set DEMO_SEED_CONFIRM=true to run the demo seed.");
  }

  const doctorPassword = requiredEnv("DEMO_DOCTOR_PASSWORD");
  const patientPassword = requiredEnv("DEMO_PATIENT_PASSWORD");

  const db = await getDatabase();
  await ensureDatabaseIndexes(db);
  await seedDefaultTaxonomy();

  const admin = await db.collection("users").findOne({ role: "ADMIN", accountStatus: "Active" }, { sort: { createdAt: 1 } });
  if (!admin) throw new Error("No active admin account found. Seed an admin first.");
  const adminId = admin._id as ObjectId;

  const doctorPasswordHash = await hashPassword(doctorPassword);
  const patientPasswordHash = await hashPassword(patientPassword);
  const now = new Date();

  const doctorIds = new Map<string, ObjectId>();
  const doctorDocs = new Map<string, DemoDoctor>();

  for (const doctor of DEMO_DOCTORS) {
    doctorDocs.set(doctor.key, doctor);
    const email = slugEmail(doctor.key);
    const applicationId = `demo-app-${doctor.key}`;
    const submittedAt = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const reviewedAt = new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000).toISOString();
    const application = {
      applicationId,
      status: "Approved" as const,
      revision: 2,
      submittedRevision: 2,
      details: {
        professionalName: doctor.professionalName,
        specialtyOrDepartment: doctor.department,
        medicalLicense: doctor.licenseNumber,
        qualifications: doctor.qualifications,
        experience: doctor.experience,
        clinicAffiliation: doctor.clinic,
        city: doctor.city,
        modes: doctor.modes,
      },
      submittedAt,
      reviewedAt,
      rejectionFeedback: null,
      statusHistory: [
        { status: "Pending" as const, at: submittedAt },
        { status: "Approved" as const, at: reviewedAt, note: "Demo seed approval." },
      ],
    };
    const badge = doctor.badgeGranted
      ? { status: "Granted" as const, grantedAt: reviewedAt, revokedAt: null }
      : { status: "NotGranted" as const, grantedAt: null, revokedAt: null };

    const userId = await upsertUserByEmail(db, email, {
      name: doctor.name,
      passwordHash: doctorPasswordHash,
      authProvider: "PASSWORD",
      role: "DOCTOR",
      accountStatus: "Active",
      bio: doctor.bio,
      phone: null,
      profileImageUrl: null,
      doctorApplication: application,
      verificationBadge: badge,
      demo: true,
      createdAt: now,
    });
    doctorIds.set(doctor.key, userId);

    await db.collection("auditLogs").updateOne(
      { action: "doctor_application.approve", targetType: "doctorApplication", targetId: applicationId, demo: true },
      { $setOnInsert: { _id: new ObjectId(), actorId: adminId, action: "doctor_application.approve", targetType: "doctorApplication", targetId: applicationId, metadata: { demo: true, note: "Demo seed approval." }, demo: true, createdAt: new Date(reviewedAt) } },
      { upsert: true },
    );
    if (doctor.badgeGranted) {
      await db.collection("auditLogs").updateOne(
        { action: "verification_badge.grant", targetType: "user", targetId: userId.toHexString(), demo: true },
        { $setOnInsert: { _id: new ObjectId(), actorId: adminId, action: "verification_badge.grant", targetType: "user", targetId: userId.toHexString(), metadata: { demo: true }, demo: true, createdAt: new Date(reviewedAt) } },
        { upsert: true },
      );
    }

    const pdf = await makeDemoPdf(doctor);
    const bucket = new GridFSBucket(db, { bucketName: "licenseDocuments" });
    const existingDoc = await db.collection("licenseDocuments").findOne({ ownerId: userId.toHexString(), demo: true });
    if (!existingDoc) {
      const gridId = new ObjectId();
      await new Promise<void>((resolve, reject) => {
        const stream = bucket.openUploadStreamWithId(gridId, `${doctor.key}-demo-license.pdf`, { metadata: { demo: true, ownerId: userId.toHexString(), contentType: "application/pdf" } });
        stream.end(pdf);
        stream.on("finish", () => resolve());
        stream.on("error", reject);
      });
      await db.collection("licenseDocuments").insertOne({
        _id: new ObjectId(),
        gridFileId: gridId.toHexString(),
        ownerId: userId.toHexString(),
        documentType: "medical-license",
        applicationId,
        name: `${doctor.key}-demo-license.pdf`,
        mimeType: "application/pdf",
        size: pdf.length,
        demo: true,
        uploadedAt: now,
      });
    }
  }

  const patientIds = new Map<string, ObjectId>();
  for (const patient of DEMO_PATIENTS) {
    const id = await upsertUserByEmail(db, patient.email, {
      name: patient.name,
      passwordHash: patientPasswordHash,
      authProvider: "PASSWORD",
      role: "PATIENT",
      accountStatus: "Active",
      bio: "Demo patient account.",
      phone: null,
      profileImageUrl: null,
      demo: true,
      createdAt: now,
    });
    patientIds.set(patient.key, id);
  }

  const datePool = nextDateStrings(20);
  const slotTimes = [
    { start: "09:00", end: "09:30" },
    { start: "10:00", end: "10:30" },
    { start: "11:00", end: "11:30" },
    { start: "14:00", end: "14:30" },
    { start: "15:00", end: "15:30" },
    { start: "16:00", end: "16:30" },
    { start: "18:00", end: "18:30" },
    { start: "19:00", end: "19:30" },
  ];

  for (const [idx, doctor] of DEMO_DOCTORS.entries()) {
    const doctorId = doctorIds.get(doctor.key)!;
    const slots = db.collection("slots");
    for (let i = 0; i < 8; i++) {
      const date = datePool[(idx + i) % datePool.length]!;
      const t = slotTimes[(idx + i) % slotTimes.length]!;
      const mode = i % 2 === 0 ? "In-Person" : "Online";
      const feeMinor = (mode === "In-Person" ? doctor.fees.inPerson : doctor.fees.online) * 100;
      const startAt = asUtc(date, t.start);
      const endAt = asUtc(date, t.end);
      const existing = await slots.findOne({ doctorId, startAt, demo: true });
      if (!existing) {
        await slots.insertOne({
          _id: new ObjectId(),
          doctorId,
          date,
          startTime: t.start,
          endTime: t.end,
          startAt,
          endAt,
          feeMinor,
          currency: "BDT",
          mode,
          status: "available",
          reservationId: null,
          appointmentId: null,
          holdExpiresAt: null,
          demo: true,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  }

  // Completed demo appointments + reviews (Paid, no Stripe IDs). Vary review counts.
  const reviewPlan: Array<{ doctorKey: string; patientKey: string; rating: number; comment: string; daysAgo: number; hour: string }> = [
    { doctorKey: "rahman", patientKey: "p1", rating: 5, comment: "Clear explanation and a calm consultation. (Demo review)", daysAgo: 20, hour: "09:00" },
    { doctorKey: "rahman", patientKey: "p2", rating: 4, comment: "Helpful follow-up advice and professional manner. (Demo review)", daysAgo: 18, hour: "10:00" },
    { doctorKey: "rahman", patientKey: "p3", rating: 5, comment: "Very thorough and easy to understand. (Demo review)", daysAgo: 16, hour: "11:00" },
    { doctorKey: "chowdhury", patientKey: "p4", rating: 5, comment: "Kind and practical guidance for my concern. (Demo review)", daysAgo: 19, hour: "09:00" },
    { doctorKey: "chowdhury", patientKey: "p5", rating: 4, comment: "Good consultation and clear next steps. (Demo review)", daysAgo: 15, hour: "10:00" },
    { doctorKey: "chowdhury", patientKey: "p6", rating: 4, comment: "Professional visit and useful advice. (Demo review)", daysAgo: 12, hour: "11:00" },
    { doctorKey: "akter", patientKey: "p1", rating: 5, comment: "Listened carefully and explained options well. (Demo review)", daysAgo: 14, hour: "09:00" },
    { doctorKey: "akter", patientKey: "p2", rating: 4, comment: "Helpful consultation experience. (Demo review)", daysAgo: 11, hour: "10:00" },
    { doctorKey: "akter", patientKey: "p3", rating: 5, comment: "Felt heard and got clear guidance. (Demo review)", daysAgo: 9, hour: "11:00" },
    { doctorKey: "hossain", patientKey: "p4", rating: 5, comment: "Very gentle and reassuring consultation. (Demo review)", daysAgo: 13, hour: "09:00" },
    { doctorKey: "hossain", patientKey: "p5", rating: 4, comment: "Good pediatric advice and clear instructions. (Demo review)", daysAgo: 10, hour: "10:00" },
    { doctorKey: "hossain", patientKey: "p6", rating: 5, comment: "Friendly and professional experience. (Demo review)", daysAgo: 8, hour: "11:00" },
    { doctorKey: "islam", patientKey: "p1", rating: 4, comment: "Clear explanation of the issue and next steps. (Demo review)", daysAgo: 17, hour: "09:00" },
    { doctorKey: "islam", patientKey: "p2", rating: 4, comment: "Professional and helpful consultation. (Demo review)", daysAgo: 7, hour: "10:00" },
    { doctorKey: "islam", patientKey: "p3", rating: 3, comment: "Decent visit overall; advice was clear. (Demo review)", daysAgo: 5, hour: "11:00" },
    { doctorKey: "sultana", patientKey: "p4", rating: 5, comment: "Helpful skin-care guidance and clear plan. (Demo review)", daysAgo: 6, hour: "09:00" },
    { doctorKey: "sultana", patientKey: "p5", rating: 4, comment: "Good consultation and practical recommendations. (Demo review)", daysAgo: 4, hour: "10:00" },
    { doctorKey: "karim", patientKey: "p6", rating: 4, comment: "Professional consultation and useful follow-up. (Demo review)", daysAgo: 3, hour: "09:00" },
    { doctorKey: "ahmed", patientKey: "p2", rating: 4, comment: "Simple, clear advice for my concern. (Demo review)", daysAgo: 2, hour: "09:00" },
  ];

  for (const [i, item] of reviewPlan.entries()) {
    const doctor = doctorDocs.get(item.doctorKey)!;
    const doctorId = doctorIds.get(item.doctorKey)!;
    const patientId = patientIds.get(item.patientKey)!;
    const patient = await db.collection("users").findOne({ _id: patientId }, { projection: { name: 1 } });
    const startDay = new Date();
    startDay.setUTCDate(startDay.getUTCDate() - item.daysAgo);
    const date = startDay.toISOString().slice(0, 10);
    const startTime = item.hour;
    const endMinute = item.hour === "11:00" ? "11:30" : `${item.hour.slice(0,2)}:30`;
    const endTime = endMinute;
    const startAt = asUtc(date, startTime);
    const endAt = asUtc(date, endTime);
    const reservationId = `demo-res-${doctor.key}-${i+1}`;
    const slotId = new ObjectId();
    const appointmentId = new ObjectId();
    const existingAppointment = await db.collection("appointments").findOne({ reservationId, demo: true });
    if (existingAppointment) continue;

    const feeMinor = (i % 2 === 0 ? doctor.fees.inPerson : doctor.fees.online) * 100;
    const mode = i % 2 === 0 ? "In-Person" : "Online";

    await db.collection("slots").insertOne({
      _id: slotId,
      doctorId,
      date,
      startTime,
      endTime,
      startAt,
      endAt,
      feeMinor,
      currency: "BDT",
      mode,
      status: "booked",
      reservationId,
      appointmentId,
      holdExpiresAt: null,
      demo: true,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection("appointments").insertOne({
      _id: appointmentId,
      patientId,
      doctorId,
      slotId,
      activeSlotId: null,
      reservationId,
      patientName: String(patient?.name ?? "Demo Patient"),
      doctorName: doctor.name,
      doctorProfessionalName: doctor.professionalName,
      doctorSpecialtyOrDepartment: doctor.department,
      doctorCity: doctor.city,
      date,
      startTime,
      endTime,
      startAt,
      endAt,
      mode,
      clinicAffiliation: doctor.clinic,
      feeMinor,
      currency: "BDT",
      symptomNote: "Demo appointment note for seeded history. (Demo data)",
      status: "Completed",
      paymentStatus: "Paid",
      holdExpiresAt: new Date(startAt.getTime() - 60 * 60 * 1000),
      attendance: "Present",
      demo: true,
      createdAt: startAt,
      updatedAt: endAt,
      confirmedAt: new Date(startAt.getTime() - 2 * 60 * 60 * 1000),
      startedAt: startAt,
      completedAt: endAt,
      cancelledAt: null,
      cancellationReason: null,
    });

    await db.collection("payments").insertOne({
      _id: new ObjectId(),
      appointmentId,
      slotId,
      reservationId,
      patientId,
      doctorId,
      amountMinor: feeMinor,
      currency: "BDT",
      status: "succeeded",
      reconciliationState: "verified",
      sessionCreationStartedAt: null,
      stripeSessionId: null,
      stripePaymentIntentId: null,
      stripeCheckoutUrl: null,
      stripeExpiresAt: null,
      holdExpiresAt: new Date(startAt.getTime() - 60 * 60 * 1000),
      stripePaymentStatus: null,
      stripeSessionStatus: null,
      lastStripeEventId: null,
      lastStripeEventType: null,
      lastReconciledAt: null,
      failureReason: null,
      manualReviewReason: null,
      demo: true,
      createdAt: startAt,
      updatedAt: endAt,
      paidAt: new Date(startAt.getTime() - 2 * 60 * 60 * 1000),
      expiredAt: null,
    });

    await db.collection("consultationNotes").updateOne(
      { appointmentId },
      { $setOnInsert: { _id: new ObjectId(), appointmentId, doctorId, patientId, diagnosisSummary: "Demo consultation summary (not real medical advice).", observations: "Demo observations recorded for seeded completed visit.", advice: "General wellness advice for demo purposes only.", followUp: "Follow up as needed. (Demo)", demo: true, createdAt: endAt, updatedAt: endAt } },
      { upsert: true },
    );

    await db.collection("prescriptions").updateOne(
      { appointmentId },
      { $setOnInsert: { _id: new ObjectId(), appointmentId, doctorId, patientId, items: [{ medicine: "Demo Vitamin", dosage: "1 tablet", frequency: "Once daily", duration: "5 days", instructions: "Demo prescription item only." }], additionalNotes: "Demo prescription. Not real medical advice.", demo: true, createdAt: endAt, updatedAt: endAt } },
      { upsert: true },
    );

    await db.collection("reviews").updateOne(
      { appointmentId },
      { $setOnInsert: { _id: new ObjectId(), appointmentId, doctorId, patientId, rating: item.rating, comment: item.comment, demo: true, createdAt: endAt } },
      { upsert: true },
    );
  }

  console.log("Demo seed complete.");
  console.log(`Doctors: ${DEMO_DOCTORS.length}, Patients: ${DEMO_PATIENTS.length}`);
  console.log("Demo records were marked with demo: true.");
}

seedDemo()
  .catch((error: unknown) => {
    console.error("Demo seed failed:", error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  })
  .finally(() => {
    void closeMongoConnection().catch(() => undefined);
  });
