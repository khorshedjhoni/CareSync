import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "../../db/mongo.js";

export type AuditLogRecord = {
  _id: ObjectId;
  actorId: ObjectId;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
};

async function auditCollection(): Promise<Collection<AuditLogRecord>> {
  const db = await getDatabase();
  return db.collection<AuditLogRecord>("auditLogs");
}

export async function insertAuditLog(record: Omit<AuditLogRecord, "_id">): Promise<void> {
  const collection = await auditCollection();
  await collection.insertOne({ _id: new ObjectId(), ...record });
}
