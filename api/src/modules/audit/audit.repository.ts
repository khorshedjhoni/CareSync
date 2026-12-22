import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "../../db/mongo.js";

export type AuditLogRecord = {
  _id: ObjectId;
  actorId?: ObjectId | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
  demo?: boolean;
  createdAt: Date;
};

export type AuditLogView = {
  id: string;
  actorId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
};

async function auditCollection(): Promise<Collection<AuditLogRecord>> {
  const db = await getDatabase();
  return db.collection<AuditLogRecord>("auditLogs");
}

export async function insertAuditLog(record: Omit<AuditLogRecord, "_id">): Promise<void> {
  const collection = await auditCollection();
  await collection.insertOne({ _id: new ObjectId(), ...record });
}

export async function listAuditLogs(options: { skip: number; limit: number }): Promise<{ items: AuditLogRecord[]; total: number }> {
  const collection = await auditCollection();
  const [items, total] = await Promise.all([
    collection.find({}).sort({ createdAt: -1 }).skip(options.skip).limit(options.limit).toArray(),
    collection.countDocuments({}),
  ]);
  return { items, total };
}
