import { ObjectId, type Collection } from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import type { ConsultationNoteRecord, PrescriptionRecord } from "./clinical.types.js";

export const CONSULTATION_NOTES_COLLECTION = "consultationNotes";
export const PRESCRIPTIONS_COLLECTION = "prescriptions";

async function notesCollection(): Promise<Collection<ConsultationNoteRecord>> {
  const db = await getDatabase();
  return db.collection<ConsultationNoteRecord>(CONSULTATION_NOTES_COLLECTION);
}

async function prescriptionsCollection(): Promise<Collection<PrescriptionRecord>> {
  const db = await getDatabase();
  return db.collection<PrescriptionRecord>(PRESCRIPTIONS_COLLECTION);
}

export async function findConsultationNoteByAppointmentId(appointmentId: ObjectId): Promise<ConsultationNoteRecord | null> {
  return (await notesCollection()).findOne({ appointmentId });
}

export async function upsertConsultationNote(
  appointmentId: ObjectId,
  doctorId: ObjectId,
  patientId: ObjectId,
  input: Pick<ConsultationNoteRecord, "diagnosisSummary" | "observations" | "advice" | "followUp">,
  now: Date,
): Promise<ConsultationNoteRecord> {
  const collection = await notesCollection();
  const result = await collection.findOneAndUpdate(
    { appointmentId },
    {
      $set: { ...input, doctorId, patientId, updatedAt: now },
      $setOnInsert: { _id: new ObjectId(), appointmentId, createdAt: now },
    },
    { upsert: true, returnDocument: "after" },
  );
  if (!result) {
    const found = await collection.findOne({ appointmentId });
    if (!found) throw new Error("Consultation note upsert failed.");
    return found;
  }
  return result;
}

export async function findPrescriptionByAppointmentId(appointmentId: ObjectId): Promise<PrescriptionRecord | null> {
  return (await prescriptionsCollection()).findOne({ appointmentId });
}

export async function upsertPrescription(
  appointmentId: ObjectId,
  doctorId: ObjectId,
  patientId: ObjectId,
  input: Pick<PrescriptionRecord, "items" | "additionalNotes">,
  now: Date,
): Promise<PrescriptionRecord> {
  const collection = await prescriptionsCollection();
  const result = await collection.findOneAndUpdate(
    { appointmentId },
    {
      $set: { ...input, doctorId, patientId, updatedAt: now },
      $setOnInsert: { _id: new ObjectId(), appointmentId, createdAt: now },
    },
    { upsert: true, returnDocument: "after" },
  );
  if (!result) {
    const found = await collection.findOne({ appointmentId });
    if (!found) throw new Error("Prescription upsert failed.");
    return found;
  }
  return result;
}
