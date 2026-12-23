import "dotenv/config";

import { GridFSBucket, ObjectId } from "mongodb";

import { isDatabaseConfigured } from "../config/env.js";
import { closeMongoConnection, getDatabase } from "../db/mongo.js";

async function cleanupDemo(): Promise<void> {
  if (!isDatabaseConfigured()) throw new Error("MONGODB_URI is not configured.");
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_CLEANUP_IN_PRODUCTION !== "true") {
    throw new Error("Refusing to clean demo data in production without ALLOW_DEMO_CLEANUP_IN_PRODUCTION=true.");
  }
  if (process.env.DEMO_CLEANUP_CONFIRM !== "true") {
    throw new Error("Set DEMO_CLEANUP_CONFIRM=true to remove demo data.");
  }

  const db = await getDatabase();
  const bucket = new GridFSBucket(db, { bucketName: "licenseDocuments" });

  const demoDocs = await db.collection("licenseDocuments").find({ demo: true }).toArray();
  for (const doc of demoDocs) {
    const gridFileId = doc.gridFileId;
    if (typeof gridFileId === "string" && ObjectId.isValid(gridFileId)) {
      try {
        await bucket.delete(new ObjectId(gridFileId));
      } catch {
        // ignore missing grid file; metadata cleanup still proceeds
      }
    }
  }

  const collections = [
    "reviews",
    "prescriptions",
    "consultationNotes",
    "payments",
    "appointments",
    "slots",
    "licenseDocuments",
    "auditLogs",
    "users",
  ] as const;

  for (const name of collections) {
    const result = await db.collection(name).deleteMany({ demo: true });
    console.log(`${name}: deleted ${result.deletedCount}`);
  }

  console.log("Demo cleanup complete.");
}

cleanupDemo()
  .catch((error: unknown) => {
    console.error("Demo cleanup failed:", error instanceof Error ? error.message : "Unknown error");
    process.exitCode = 1;
  })
  .finally(() => {
    void closeMongoConnection().catch(() => undefined);
  });
