import { ObjectId, type Collection } from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import type { ReviewRecord } from "./review.types.js";

export const REVIEWS_COLLECTION = "reviews";

async function reviewsCollection(): Promise<Collection<ReviewRecord>> {
  const db = await getDatabase();
  return db.collection<ReviewRecord>(REVIEWS_COLLECTION);
}

export async function findReviewByAppointmentId(appointmentId: ObjectId): Promise<ReviewRecord | null> {
  return (await reviewsCollection()).findOne({ appointmentId });
}

export async function findReviewsByDoctorId(doctorId: ObjectId): Promise<ReviewRecord[]> {
  return (await reviewsCollection()).find({ doctorId }).sort({ createdAt: -1 }).toArray();
}

export async function createReview(record: Omit<ReviewRecord, "_id">): Promise<ReviewRecord> {
  const collection = await reviewsCollection();
  const doc: ReviewRecord = { _id: new ObjectId(), ...record };
  await collection.insertOne(doc);
  return doc;
}
