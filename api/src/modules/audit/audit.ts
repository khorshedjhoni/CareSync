import { ObjectId } from "mongodb";

import { getDatabase } from "../../db/mongo.js";

export type AuditLog = {
  _id: ObjectId;
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: Date;
};

export type AuditInput = {
  actor: string;
  action: string;
  targetType: string;
  targetId: string;
  metadata?: Record<string, unknown>;
};

export async function recordAudit(input: AuditInput): Promise<void> {
  const database = await getDatabase();
  const collection = database.collection<AuditLog>("auditLogs");
  const document: AuditLog = {
    _id: new ObjectId(),
    actor: input.actor,
    action: input.action,
    targetType: input.targetType,
    targetId: input.targetId,
    metadata: input.metadata ?? {},
    createdAt: new Date(),
  };
  await collection.insertOne(document);
}
