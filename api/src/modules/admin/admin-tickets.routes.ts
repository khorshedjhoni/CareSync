import type { Request, RequestHandler } from "express";
import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import { AppError } from "../../lib/http-error.js";
import { parseObjectIdParam } from "../../lib/object-id.js";
import { ensurePlainObject, rejectUnknownFields, validationError } from "../users/user.validation.js";
import { insertAuditLog } from "../audit/audit.repository.js";
import { listSupportTickets, updateSupportTicketStatus, type SupportTicketStatus } from "../contact/contact.repository.js";

function parsePagination(query: Record<string, unknown>): { page: number; limit: number; skip: number } {
  const rawPage = query.page;
  const rawLimit = query.limit;
  const page = rawPage === undefined ? 1 : Number(rawPage);
  const limit = rawLimit === undefined ? 20 : Number(rawLimit);
  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(400, "INVALID_QUERY", "page must be an integer >= 1.");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, "INVALID_QUERY", "limit must be an integer between 1 and 100.");
  }
  return { page, limit, skip: (page - 1) * limit };
}

function requireUser(req: Request): NonNullable<Request["authUser"]> {
  if (!req.authUser) throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  return req.authUser;
}

function parseStatus(value: unknown): SupportTicketStatus {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, ["status"]);
  if (input.status !== "Open" && input.status !== "In Progress" && input.status !== "Resolved" && input.status !== "Closed") {
    throw validationError("Invalid support ticket status.", "status");
  }
  return input.status;
}

export const adminTicketsRouter: Router = Router();

adminTicketsRouter.get("/support-tickets", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
  const { items, total } = await listSupportTickets({ skip, limit });
  res.status(200).json({
    tickets: items.map((t) => ({
      id: t._id.toHexString(),
      name: t.name,
      email: t.email,
      subject: t.subject,
      message: t.message,
      status: t.status,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
    pagination: { page, limit, total },
  });
});

adminTicketsRouter.patch("/support-tickets/:id/status", requireTrustedOrigin, requireAuth, requireRole("ADMIN"), (async (req, res) => {
  const actor = requireUser(req);
  const id = parseObjectIdParam(req.params.id);
  const status = parseStatus(req.body);
  const updated = await updateSupportTicketStatus(id, status, new Date());
  if (!updated) throw new AppError(404, "NOT_FOUND", "Support ticket not found.");
  await insertAuditLog({
    actorId: actor.id,
    action: "support_ticket.status_changed",
    targetType: "support_ticket",
    targetId: updated._id.toHexString(),
    metadata: { status },
    createdAt: new Date(),
  });
  res.status(200).json({
    ticket: {
      id: updated._id.toHexString(),
      name: updated.name,
      email: updated.email,
      subject: updated.subject,
      message: updated.message,
      status: updated.status,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}) as RequestHandler);
