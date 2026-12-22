import { ObjectId, type Collection } from "mongodb";

import { getDatabase } from "../../db/mongo.js";

export const SUPPORT_TICKETS_COLLECTION = "supportTickets";

export type SupportTicketDocument = {
  _id: ObjectId;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "Open";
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
