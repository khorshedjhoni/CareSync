import { ObjectId, type Collection } from "mongodb";

import { getDatabase } from "../../db/mongo.js";

export const SUPPORT_TICKETS_COLLECTION = "supportTickets";

export type SupportTicketStatus = "Open" | "In Progress" | "Resolved" | "Closed";

export type SupportTicketDocument = {
  _id: ObjectId;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: SupportTicketStatus;
  createdAt: Date;
  updatedAt: Date;
};

export type NewSupportTicket = {
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "Open";
  createdAt: Date;
  updatedAt: Date;
};

async function supportTicketsCollection(): Promise<Collection<SupportTicketDocument>> {
  const database = await getDatabase();
  return database.collection<SupportTicketDocument>(SUPPORT_TICKETS_COLLECTION);
}

export async function insertSupportTicket(
  ticket: NewSupportTicket,
): Promise<SupportTicketDocument> {
  const collection = await supportTicketsCollection();
  const document: SupportTicketDocument = { _id: new ObjectId(), ...ticket };
  await collection.insertOne(document);
  return document;
}

export async function listSupportTickets(options: { skip: number; limit: number }): Promise<{ items: SupportTicketDocument[]; total: number }> {
  const collection = await supportTicketsCollection();
  const [items, total] = await Promise.all([
    collection.find({}).sort({ createdAt: -1 }).skip(options.skip).limit(options.limit).toArray(),
    collection.countDocuments({}),
  ]);
  return { items, total };
}

export async function updateSupportTicketStatus(
  id: ObjectId,
  status: SupportTicketStatus,
  now: Date,
): Promise<SupportTicketDocument | null> {
  const collection = await supportTicketsCollection();
  return collection.findOneAndUpdate(
    { _id: id },
    { $set: { status, updatedAt: now } },
    { returnDocument: "after" },
  );
}
