import {
  ObjectId,
  type ClientSession,
  type Collection,
  type Filter,
} from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import { getErrorCode } from "../../lib/mongo-errors.js";
import type {
  PaymentAttemptRecord,
  PaymentAttemptStatus,
  PaymentReconciliationState,
} from "./payment.types.js";

export const PAYMENTS_COLLECTION = "payments";

async function paymentsCollection(): Promise<Collection<PaymentAttemptRecord>> {
  const database = await getDatabase();
  return database.collection<PaymentAttemptRecord>(PAYMENTS_COLLECTION);
}

export async function findPaymentAttemptById(
  id: ObjectId,
  session?: ClientSession,
): Promise<PaymentAttemptRecord | null> {
  const collection = await paymentsCollection();
  return session
    ? collection.findOne({ _id: id }, { session })
    : collection.findOne({ _id: id });
}

export async function findLatestPaymentAttemptForAppointment(
  appointmentId: ObjectId,
  session?: ClientSession,
): Promise<PaymentAttemptRecord | null> {
  const collection = await paymentsCollection();
  const options = session ? { session } : undefined;
  return collection.findOne({ appointmentId }, { sort: { createdAt: -1 }, ...options });
}

export async function findPaymentAttemptByStripeSessionId(
  stripeSessionId: string,
  session?: ClientSession,
): Promise<PaymentAttemptRecord | null> {
  const collection = await paymentsCollection();
  return session
    ? collection.findOne({ stripeSessionId }, { session })
    : collection.findOne({ stripeSessionId });
}

export async function findPaymentAttemptForReservation(
  appointmentId: ObjectId,
  reservationId: string,
  session?: ClientSession,
): Promise<PaymentAttemptRecord | null> {
  const collection = await paymentsCollection();
  const filter: Filter<PaymentAttemptRecord> = { appointmentId, reservationId };
  return session
    ? collection.findOne(filter, { sort: { createdAt: -1 }, session })
    : collection.findOne(filter, { sort: { createdAt: -1 } });
}

export async function insertPaymentAttempt(
  record: PaymentAttemptRecord,
  session?: ClientSession,
): Promise<void> {
  const collection = await paymentsCollection();
  if (session) {
    await collection.insertOne(record, { session });
    return;
  }

  await collection.insertOne(record);
}

export async function updatePaymentAttemptById(
  id: ObjectId,
  updates: Partial<PaymentAttemptRecord>,
  session?: ClientSession,
): Promise<PaymentAttemptRecord | null> {
  const collection = await paymentsCollection();
  const options = {
    returnDocument: "after" as const,
    ...(session ? { session } : {}),
  };

  return collection.findOneAndUpdate({ _id: id }, { $set: updates }, options);
}

export async function markPaymentAttemptCheckoutCreated(
  id: ObjectId,
  updates: {
    stripeSessionId: string;
    stripeCheckoutUrl: string | null;
    stripeExpiresAt: Date;
    stripePaymentStatus: string | null;
    stripeSessionStatus: string | null;
    status: PaymentAttemptStatus;
    reconciliationState: PaymentReconciliationState;
    updatedAt: Date;
  },
  session?: ClientSession,
): Promise<PaymentAttemptRecord | null> {
  return updatePaymentAttemptById(id, updates, session);
}

export function isDuplicateMongoKey(error: unknown): boolean {
  return getErrorCode(error) === 11000;
}

export async function findPaymentAttemptsByAppointmentIds(
  appointmentIds: ObjectId[],
): Promise<PaymentAttemptRecord[]> {
  if (appointmentIds.length === 0) {
    return [];
  }

  const collection = await paymentsCollection();
  return collection
    .find({ appointmentId: { $in: appointmentIds } })
    .sort({ createdAt: -1 })
    .toArray();
}

export async function findPaymentAttemptsByPatientId(
  patientId: ObjectId,
): Promise<PaymentAttemptRecord[]> {
  const collection = await paymentsCollection();
  return collection
    .find({ patientId })
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();
}


export async function listPaymentAttemptsForAdmin(options: { skip: number; limit: number }): Promise<{ items: PaymentAttemptRecord[]; total: number }> {
  const collection = await paymentsCollection();
  const [items, total] = await Promise.all([
    collection.find({}).sort({ createdAt: -1 }).skip(options.skip).limit(options.limit).toArray(),
    collection.countDocuments({}),
  ]);
  return { items, total };
}
