import type { SupportTicketDocument } from "./contact.repository.js";
import { insertSupportTicket } from "./contact.repository.js";
import type { ContactInput } from "./contact.validation.js";

export type PublicSupportTicket = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "Open" | "In Progress" | "Resolved" | "Closed";
  createdAt: string;
};

export async function createSupportTicket(
  input: ContactInput,
): Promise<PublicSupportTicket> {
  const now = new Date();
  const ticket = await insertSupportTicket({
    name: input.name,
    email: input.email,
    subject: input.subject,
    message: input.message,
    status: "Open",
    createdAt: now,
    updatedAt: now,
  });

  return toPublicSupportTicket(ticket);
}

export function toPublicSupportTicket(
  ticket: SupportTicketDocument,
): PublicSupportTicket {
  return {
    id: ticket._id.toHexString(),
    name: ticket.name,
    email: ticket.email,
    subject: ticket.subject,
    message: ticket.message,
    status: ticket.status,
    createdAt: ticket.createdAt.toISOString(),
  };
}

