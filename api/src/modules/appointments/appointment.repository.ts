import {
  type ClientSession,
  type Collection,
  type Document,
  type Filter,
  ObjectId,
} from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import type { AppointmentRecord } from "./appointment.types.js";

export const APPOINTMENTS_COLLECTION = "appointments";

/**
 * Payment-attempt documents are owned by the later payment phase. Phase 7
 * only reads this collection to decide whether a held reservation is safe to
 * release. Any matching attempt means the payment outcome may be in progress
 * or uncertain, so the hold is never released.
 */
export const PAYMENT_ATTEMPTS_COLLECTION = "payments";

async function appointmentsCollection(): Promise<
  Collection<AppointmentRecord>
> {
  const database = await getDatabase();
  return database.collection<AppointmentRecord>(APPOINTMENTS_COLLECTION);
}

export async function insertAppointment(
  record: AppointmentRecord,
  session: ClientSession,
): Promise<void> {
  const collection = await appointmentsCollection();
  await collection.insertOne(record, { session });
}

export async function findAppointmentById(
  appointmentId: ObjectId,
  session?: ClientSession,
): Promise<AppointmentRecord | null> {
  const collection = await appointmentsCollection();
  if (session) {
    return collection.findOne({ _id: appointmentId }, { session });
  }

  return collection.findOne({ _id: appointmentId });
}

export async function findAppointmentsByPatientId(
  patientId: ObjectId,
): Promise<AppointmentRecord[]> {
  const collection = await appointmentsCollection();
  return collection
    .find({ patientId })
    .sort({ startAt: -1, createdAt: -1 })
    .toArray();
}

export async function findAppointmentsByDoctorId(
  doctorId: ObjectId,
): Promise<AppointmentRecord[]> {
  const collection = await appointmentsCollection();
  return collection
    .find({ doctorId })
    .sort({ startAt: 1, createdAt: 1 })
    .toArray();
}

export async function findConflictingDoctorAppointment(
  input: {
    doctorId: ObjectId;
    startAt: Date;
    endAt: Date;
  },
  session: ClientSession,
): Promise<{ _id: ObjectId } | null> {
  const collection = await appointmentsCollection();
  return collection.findOne(
    {
      doctorId: input.doctorId,
      status: { $in: ["Confirmed", "In-Progress"] },
      startAt: { $lt: input.endAt },
      endAt: { $gt: input.startAt },
    },
    { session, projection: { _id: 1 } },
  );
}

export async function startAppointmentForDoctor(
  appointmentId: ObjectId,
  doctorId: ObjectId,
  now: Date,
): Promise<AppointmentRecord | null> {
  const collection = await appointmentsCollection();
  return collection.findOneAndUpdate(
    {
      _id: appointmentId,
      doctorId,
      status: "Confirmed",
      paymentStatus: "Paid",
    },
    {
      $set: {
        status: "In-Progress",
        startedAt: now,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );
}

export async function completeAppointmentForDoctor(
  appointmentId: ObjectId,
  doctorId: ObjectId,
  now: Date,
): Promise<AppointmentRecord | null> {
  const collection = await appointmentsCollection();
  return collection.findOneAndUpdate(
    {
      _id: appointmentId,
      doctorId,
      status: "In-Progress",
      paymentStatus: "Paid",
    },
    {
      $set: {
        status: "Completed",
        completedAt: now,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );
}

export async function updateAttendanceForDoctor(
  appointmentId: ObjectId,
  doctorId: ObjectId,
  attendance: "Present" | "Absent",
  now: Date,
): Promise<AppointmentRecord | null> {
  const collection = await appointmentsCollection();
  return collection.findOneAndUpdate(
    {
      _id: appointmentId,
      doctorId,
      status: { $in: ["Confirmed", "In-Progress", "Completed"] },
    },
    {
      $set: {
        attendance,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );
}

export async function hasPaymentAttemptForHold(
  hold: {
    appointmentId: ObjectId | null;
    slotId: ObjectId;
    reservationId: string;
  },
  session: ClientSession,
): Promise<boolean> {
  const database = await getDatabase();
  const conditions: Filter<Document>[] = [
    { slotId: hold.slotId },
    { reservationId: hold.reservationId },
  ];

  if (hold.appointmentId) {
    conditions.push({ appointmentId: hold.appointmentId });
  }

  const attempt = await database
    .collection(PAYMENT_ATTEMPTS_COLLECTION)
    .findOne(
      { $or: conditions },
      { session, projection: { _id: 1 } },
    );

  return attempt !== null;
}

export async function cancelExpiredPendingAppointment(
  appointmentId: ObjectId,
  slotId: ObjectId,
  reservationId: string,
  now: Date,
  session: ClientSession,
): Promise<boolean> {
  const collection = await appointmentsCollection();
  const result = await collection.updateOne(
    {
      _id: appointmentId,
      slotId,
      reservationId,
      status: "Pending",
      paymentStatus: "Unpaid",
    },
    {
      $set: {
        status: "Cancelled",
        activeSlotId: null,
        cancelledAt: now,
        cancellationReason:
          "The reservation hold expired before payment was started.",
        updatedAt: now,
      },
    },
    { session },
  );

  return result.modifiedCount === 1;
}

export async function cancelPendingAppointmentByPatient(
  appointmentId: ObjectId,
  patientId: ObjectId,
  now: Date,
  reason: string,
): Promise<AppointmentRecord | null> {
  const collection = await appointmentsCollection();
  return collection.findOneAndUpdate(
    {
      _id: appointmentId,
      patientId,
      status: "Pending",
      paymentStatus: "Unpaid",
    },
    {
      $set: {
        status: "Cancelled",
        activeSlotId: null,
        cancelledAt: now,
        cancellationReason: reason,
        updatedAt: now,
      },
    },
    { returnDocument: "after" },
  );
}

export async function clearActiveSlotForCancelledAppointment(
  appointmentId: ObjectId,
  slotId: ObjectId,
  reservationId: string,
  now: Date,
  session: ClientSession,
): Promise<void> {
  const collection = await appointmentsCollection();
  await collection.updateOne(
    {
      _id: appointmentId,
      slotId,
      reservationId,
      status: "Cancelled",
    },
    {
      $set: {
        activeSlotId: null,
        updatedAt: now,
      },
    },
    { session },
  );
}

export async function updateAppointmentById(
  appointmentId: ObjectId,
  updates: Partial<AppointmentRecord>,
  session?: ClientSession,
): Promise<AppointmentRecord | null> {
  const collection = await appointmentsCollection();
  const options = {
    returnDocument: "after" as const,
    ...(session ? { session } : {}),
  };

  return collection.findOneAndUpdate(
    { _id: appointmentId },
    { $set: updates },
    options,
  );
}


export async function listAppointmentsForAdmin(options: { skip: number; limit: number }): Promise<{ items: AppointmentRecord[]; total: number }> {
  const collection = await appointmentsCollection();
  const [items, total] = await Promise.all([
    collection.find({}).sort({ createdAt: -1 }).skip(options.skip).limit(options.limit).toArray(),
    collection.countDocuments({}),
  ]);
  return { items, total };
}
