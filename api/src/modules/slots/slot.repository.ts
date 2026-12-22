import {
  ObjectId,
  type ClientSession,
  type Collection,
  type Filter,
} from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import type { SlotRecord } from "./slot.types.js";

export const SLOTS_COLLECTION = "slots";
const APPOINTMENTS_COLLECTION = "appointments";

export type SlotScheduleUpdate = {
  date: string;
  startTime: string;
  endTime: string;
  startAt: Date;
  endAt: Date;
  feeMinor: number;
  mode: SlotRecord["mode"];
  updatedAt: Date;
};

async function slotsCollection(): Promise<Collection<SlotRecord>> {
  const database = await getDatabase();
  return database.collection<SlotRecord>(SLOTS_COLLECTION);
}

export async function findSlotsByDoctor(
  doctorId: ObjectId,
): Promise<SlotRecord[]> {
  const collection = await slotsCollection();
  return collection
    .find({ doctorId })
    .sort({ startAt: 1 })
    .limit(500)
    .toArray();
}

export async function findPublicAvailableSlots(
  doctorId: ObjectId,
  now: Date,
): Promise<SlotRecord[]> {
  const collection = await slotsCollection();
  return collection
    .find({
      doctorId,
      status: "available",
      startAt: { $gt: now },
    })
    .sort({ startAt: 1 })
    .limit(200)
    .toArray();
}

export async function findSlotForDoctorById(
  slotId: ObjectId,
  doctorId: ObjectId,
  session: ClientSession,
): Promise<SlotRecord | null> {
  const collection = await slotsCollection();
  return collection.findOne({ _id: slotId, doctorId }, { session });
}

export async function findSlotById(
  slotId: ObjectId,
  session: ClientSession,
): Promise<SlotRecord | null> {
  const collection = await slotsCollection();
  return collection.findOne({ _id: slotId }, { session });
}

export async function findExpiredHeldSlots(
  now: Date,
  limit: number,
): Promise<SlotRecord[]> {
  const collection = await slotsCollection();
  return collection
    .find({
      status: "held",
      holdExpiresAt: { $lte: now },
    })
    .sort({ holdExpiresAt: 1 })
    .limit(limit)
    .toArray();
}

export async function claimAvailableSlot(
  claim: {
    slotId: ObjectId;
    doctorId: ObjectId;
    now: Date;
    reservationId: string;
    appointmentId: ObjectId;
    holdExpiresAt: Date;
  },
  session: ClientSession,
): Promise<SlotRecord | null> {
  const collection = await slotsCollection();
  return collection.findOneAndUpdate(
    {
      _id: claim.slotId,
      doctorId: claim.doctorId,
      status: "available",
      startAt: { $gt: claim.now },
      reservationId: null,
      appointmentId: null,
      holdExpiresAt: null,
    },
    {
      $set: {
        status: "held",
        reservationId: claim.reservationId,
        appointmentId: claim.appointmentId,
        holdExpiresAt: claim.holdExpiresAt,
        updatedAt: claim.now,
      },
    },
    {
      session,
      returnDocument: "after",
    },
  );
}

export async function releaseExpiredHeldSlot(
  slotId: ObjectId,
  reservationId: string,
  now: Date,
  session: ClientSession,
): Promise<boolean> {
  const collection = await slotsCollection();
  const result = await collection.updateOne(
    {
      _id: slotId,
      status: "held",
      reservationId,
      holdExpiresAt: { $lte: now },
    },
    {
      $set: {
        status: "available",
        reservationId: null,
        appointmentId: null,
        holdExpiresAt: null,
        updatedAt: now,
      },
    },
    { session },
  );

  return result.modifiedCount === 1;
}

export async function releaseHeldSlotByReservation(
  slotId: ObjectId,
  appointmentId: ObjectId,
  reservationId: string,
  now: Date,
  session?: ClientSession,
): Promise<boolean> {
  const collection = await slotsCollection();
  const result = await collection.updateOne(
    {
      _id: slotId,
      status: "held",
      reservationId,
      appointmentId,
    },
    {
      $set: {
        status: "available",
        reservationId: null,
        appointmentId: null,
        holdExpiresAt: null,
        updatedAt: now,
      },
    },
    session ? { session } : undefined,
  );

  return result.modifiedCount === 1;
}

export async function hasOverlappingSlot(
  doctorId: ObjectId,
  startAt: Date,
  endAt: Date,
  excludeSlotId: ObjectId | null,
  session: ClientSession,
): Promise<boolean> {
  const collection = await slotsCollection();
  const filter: Filter<SlotRecord> = {
    doctorId,
    startAt: { $lt: endAt },
    endAt: { $gt: startAt },
  };

  if (excludeSlotId) {
    filter._id = { $ne: excludeSlotId };
  }

  const overlap = await collection.findOne(filter, {
    session,
    projection: { _id: 1 },
  });
  return overlap !== null;
}

export async function hasActiveAppointmentForSlot(
  slotId: ObjectId,
  session: ClientSession,
): Promise<boolean> {
  const database = await getDatabase();
  const appointment = await database
    .collection(APPOINTMENTS_COLLECTION)
    .findOne(
      {
        slotId,
        status: { $ne: "Cancelled" },
      },
      {
        session,
        projection: { _id: 1 },
      },
    );
  return appointment !== null;
}

export async function insertSlot(
  record: SlotRecord,
  session: ClientSession,
): Promise<void> {
  const collection = await slotsCollection();
  await collection.insertOne(record, { session });
}

export async function updateAvailableSlot(
  slotId: ObjectId,
  doctorId: ObjectId,
  updates: SlotScheduleUpdate,
  session: ClientSession,
): Promise<SlotRecord | null> {
  const collection = await slotsCollection();
  return collection.findOneAndUpdate(
    {
      _id: slotId,
      doctorId,
      status: "available",
    },
    { $set: updates },
    {
      session,
      returnDocument: "after",
    },
  );
}

export async function deleteAvailableSlot(
  slotId: ObjectId,
  doctorId: ObjectId,
  session: ClientSession,
): Promise<boolean> {
  const collection = await slotsCollection();
  const result = await collection.deleteOne(
    {
      _id: slotId,
      doctorId,
      status: "available",
    },
    { session },
  );
  return result.deletedCount === 1;
}
