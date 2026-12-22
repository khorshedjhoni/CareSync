import {
  ObjectId,
  type ClientSession,
  type Collection,
} from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import {
  isDuplicateKeyError,
  RetryWholeTransactionError,
} from "../../db/transactions.js";

export const SCHEDULE_VERSIONS_COLLECTION = "scheduleVersions";

export type ScheduleVersionRecord = {
  _id: ObjectId;
  doctorId: ObjectId;
  date: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

async function scheduleVersionsCollection(): Promise<
  Collection<ScheduleVersionRecord>
> {
  const database = await getDatabase();
  return database.collection<ScheduleVersionRecord>(
    SCHEDULE_VERSIONS_COLLECTION,
  );
}

/**
 * Locks one doctor/date schedule document inside the caller's transaction.
 * The first creation of a version document is protected by the unique
 * (doctorId, date) index; a duplicate-key race retries the whole transaction.
 */
export async function incrementScheduleVersionForDate(
  doctorId: ObjectId,
  date: string,
  session: ClientSession,
): Promise<number> {
  const collection = await scheduleVersionsCollection();
  const now = new Date();
  const existing = await collection.findOne({ doctorId, date }, { session });

  let documentId: ObjectId;
  let expectedVersion: number;

  if (existing) {
    documentId = existing._id;
    expectedVersion = existing.version;
  } else {
    const created: ScheduleVersionRecord = {
      _id: new ObjectId(),
      doctorId,
      date,
      version: 0,
      createdAt: now,
      updatedAt: now,
    };

    try {
      await collection.insertOne(created, { session });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new RetryWholeTransactionError(
          "The schedule version was created in another transaction.",
        );
      }
      throw error;
    }

    documentId = created._id;
    expectedVersion = 0;
  }

  const updated = await collection.findOneAndUpdate(
    {
      _id: documentId,
      doctorId,
      date,
      version: expectedVersion,
    },
    {
      $inc: { version: 1 },
      $set: { updatedAt: now },
    },
    {
      session,
      returnDocument: "after",
    },
  );

  if (!updated) {
    throw new RetryWholeTransactionError(
      "The schedule version changed in another transaction.",
    );
  }

  return updated.version;
}
