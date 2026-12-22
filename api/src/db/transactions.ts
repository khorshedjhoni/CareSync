import {
  MongoServerError,
  type ClientSession,
  type MongoClient,
} from "mongodb";

import { AppError } from "../lib/http-error.js";
import { getMongoClient } from "./mongo.js";

const MAX_TRANSACTION_ATTEMPTS = 5;
const MAX_COMMIT_ATTEMPTS = 4;

export class RetryWholeTransactionError extends Error {
  constructor(message = "Retry the schedule transaction.") {
    super(message);
    this.name = "RetryWholeTransactionError";
  }
}

export function isDuplicateKeyError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  if (error instanceof MongoServerError && error.code === 11000) {
    return true;
  }

  return (error as { code?: unknown }).code === 11000;
}

function hasErrorLabel(error: unknown, label: string): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as {
    hasErrorLabel?: unknown;
    errorLabels?: unknown;
  };

  if (typeof candidate.hasErrorLabel === "function") {
    try {
      return Boolean((candidate.hasErrorLabel as (value: string) => boolean)(label));
    } catch {
      return false;
    }
  }

  return Array.isArray(candidate.errorLabels) && candidate.errorLabels.includes(label);
}

function getErrorCode(error: unknown): number | null {
  if (!error || typeof error !== "object") {
    return null;
  }

  const code = (error as { code?: unknown }).code;
  return typeof code === "number" ? code : null;
}

function isTransientTransactionError(error: unknown): boolean {
  if (error instanceof RetryWholeTransactionError) {
    return true;
  }

  if (hasErrorLabel(error, "TransientTransactionError")) {
    return true;
  }

  const code = getErrorCode(error);
  // 112 WriteConflict, 251 NoSuchTransaction, 24 LockTimeout.
  return code === 112 || code === 251 || code === 24;
}

function isUnknownCommitResult(error: unknown): boolean {
  return hasErrorLabel(error, "UnknownTransactionCommitResult");
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function retryDelay(attempt: number): Promise<void> {
  const base = Math.min(20 * 2 ** (attempt - 1), 250);
  return delay(base + Math.floor(Math.random() * 25));
}

async function commitTransactionWithRetry(session: ClientSession): Promise<void> {
  for (let attempt = 1; attempt <= MAX_COMMIT_ATTEMPTS; attempt += 1) {
    try {
      await session.commitTransaction();
      return;
    } catch (error) {
      if (!isUnknownCommitResult(error)) {
        throw error;
      }

      if (attempt === MAX_COMMIT_ATTEMPTS) {
        throw new AppError(
          503,
          "COMMIT_OUTCOME_UNKNOWN",
          "The schedule update could not be confirmed. Refresh the latest schedule before trying again.",
        );
      }

      await retryDelay(attempt);
    }
  }
}

export async function runInTransaction<T>(
  work: (session: ClientSession) => Promise<T>,
): Promise<T> {
  const client: MongoClient = await getMongoClient();
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_TRANSACTION_ATTEMPTS; attempt += 1) {
    const session = client.startSession();

    try {
      session.startTransaction({
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
      });

      const result = await work(session);
      await commitTransactionWithRetry(session);
      return result;
    } catch (error) {
      lastError = error;

      if (session.inTransaction()) {
        try {
          await session.abortTransaction();
        } catch {
          // Aborting is best effort; the session is ended below.
        }
      }

      if (error instanceof AppError || !isTransientTransactionError(error)) {
        throw error;
      }

      if (attempt === MAX_TRANSACTION_ATTEMPTS) {
        break;
      }

      await retryDelay(attempt);
    } finally {
      await session.endSession();
    }
  }

  if (lastError instanceof AppError) {
    throw lastError;
  }

  throw new AppError(
    409,
    "CONFLICT",
    "Your schedule changed in another session. Please refresh and try again.",
  );
}
