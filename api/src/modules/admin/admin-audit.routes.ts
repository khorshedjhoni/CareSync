import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { AppError } from "../../lib/http-error.js";
import type { Request } from "express";
import { listAuditLogs } from "../audit/audit.repository.js";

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

export const adminAuditRouter: Router = Router();

adminAuditRouter.get("/audit-logs", requireAuth, requireRole("ADMIN"), async (req, res) => {
  requireUser(req);
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
  const { items, total } = await listAuditLogs({ skip, limit });
  res.status(200).json({
    logs: items.map((log) => ({
      id: log._id.toHexString(),
      actorId: log.actorId ? log.actorId.toHexString() : null,
      action: log.action,
      targetType: log.targetType,
      targetId: log.targetId,
      metadata: log.metadata ?? {},
      createdAt: log.createdAt.toISOString(),
    })),
    pagination: { page, limit, total },
  });
});
