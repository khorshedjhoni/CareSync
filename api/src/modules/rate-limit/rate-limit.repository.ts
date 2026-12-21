import type { Collection } from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import { isDuplicateKeyError } from "../../lib/mongo-errors.js";

export const RATE_LIMITS_COLLECTION = "rateLimits";

type RateLimitDocument = {
  _id: string;
  action: string;
  scope: string;
  windowStart: Date;
  count: number;
  expiresAt: Date;
};

export type RateLimitBucketInput = {
  id: string;
  action: string;
  scope: string;
  windowStart: Date;
  expiresAt: Date;
};

const MAX_UPSERT_ATTEMPTS = 3;

async function rateLimitsCollection(): Promise<Collection<RateLimitDocument>> {
  const database = await getDatabase();
  return database.collection<RateLimitDocument>(RATE_LIMITS_COLLECTION);
}

export async function incrementRateLimitBucket(
  input: RateLimitBucketInput,
): Promise<number> {
  for (let attempt = 1; attempt <= MAX_UPSERT_ATTEMPTS; attempt += 1) {
    try {
      const collection = await rateLimitsCollection();
      const updated = await collection.findOneAndUpdate(
        { _id: input.id },
        {
          $inc: { count: 1 },
          $setOnInsert: {
            action: input.action,
            scope: input.scope,
            windowStart: input.windowStart,
            expiresAt: input.expiresAt,
          },
        },
        {
          upsert: true,
          returnDocument: "after",
          projection: { count: 1 },
        },
      );

      if (!updated) {
        throw new Error("Rate limit bucket update returned no document.");
      }

      return updated.count;
    } catch (error) {
      if (isDuplicateKeyError(error) && attempt < MAX_UPSERT_ATTEMPTS) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Rate limit bucket update failed.");
}
