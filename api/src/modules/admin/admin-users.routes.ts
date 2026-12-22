import type { Request, RequestHandler } from "express";
import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import { AppError } from "../../lib/http-error.js";
import { parseObjectIdParam } from "../../lib/object-id.js";
import * as usersRepo from "../users/users.repository.js";
import { insertAuditLog } from "../audit/audit.repository.js";
import { toPublicUser, type UserRole } from "../users/user.types.js";
import { ensurePlainObject, rejectUnknownFields, validationError } from "../users/user.validation.js";

function requireUser(req: Request): NonNullable<Request["authUser"]> {
  if (!req.authUser) throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  return req.authUser;
}

function parseStatusInput(value: unknown): "Active" | "Suspended" {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, ["accountStatus"]);
  if (input.accountStatus !== "Active" && input.accountStatus !== "Suspended") {
    throw validationError("Account status must be Active or Suspended.", "accountStatus");
  }
  return input.accountStatus;
}

function parseRoleInput(value: unknown): "PATIENT" | "DOCTOR" {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, ["role"]);
  if (input.role !== "PATIENT" && input.role !== "DOCTOR") {
    throw validationError("Role can only be changed between PATIENT and DOCTOR.", "role");
  }
  return input.role;
}

export const adminUsersRouter: Router = Router();

adminUsersRouter.get("/users", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const search = typeof req.query.search === "string" ? req.query.search : undefined;
  const role =
    req.query.role === "PATIENT" || req.query.role === "DOCTOR" || req.query.role === "ADMIN"
      ? req.query.role
      : undefined;
  const accountStatus =
    req.query.status === "Active" || req.query.status === "Suspended" ? req.query.status : undefined;
  const users = await usersRepo.listUsers({
    ...(search ? { search } : {}),
    ...(role ? { role } : {}),
    ...(accountStatus ? { accountStatus } : {}),
  });
  res.status(200).json({ users: users.map(toPublicUser) });
});

adminUsersRouter.patch(
  "/users/:userId/status",
  requireTrustedOrigin,
  requireAuth,
  requireRole("ADMIN"),
  (async (req, res) => {
    const actor = requireUser(req);
    const userId = parseObjectIdParam(req.params.userId);
    const accountStatus = parseStatusInput(req.body);
    const target = await usersRepo.findUserById(userId);
    if (!target) throw new AppError(404, "NOT_FOUND", "User not found.");
    if (target._id.equals(actor.id)) {
      throw new AppError(409, "ADMIN_SELF_ACTION_BLOCKED", "You cannot change your own account status.");
    }
    if (target.role === "ADMIN") {
      throw new AppError(409, "ADMIN_SAFEGUARD", "Admin accounts cannot be suspended or reactivated through this action.");
    }

    const updated = await usersRepo.updateUserStatusById(userId, accountStatus, new Date());
    if (!updated) throw new AppError(404, "NOT_FOUND", "User not found.");
    await insertAuditLog({
      actorId: actor.id,
      action: "user.status_changed",
      targetType: "user",
      targetId: updated._id.toHexString(),
      metadata: { from: target.accountStatus, to: accountStatus, role: updated.role },
      createdAt: new Date(),
    });
    res.status(200).json({ user: toPublicUser(updated) });
  }) as RequestHandler,
);

adminUsersRouter.patch(
  "/users/:userId/role",
  requireTrustedOrigin,
  requireAuth,
  requireRole("ADMIN"),
  (async (req, res) => {
    const actor = requireUser(req);
    const userId = parseObjectIdParam(req.params.userId);
    const nextRole = parseRoleInput(req.body);
    const target = await usersRepo.findUserById(userId);
    if (!target) throw new AppError(404, "NOT_FOUND", "User not found.");
    if (target._id.equals(actor.id)) {
      throw new AppError(409, "ADMIN_SELF_ACTION_BLOCKED", "You cannot change your own role.");
    }
    if (target.role === "ADMIN") {
      throw new AppError(409, "ADMIN_SAFEGUARD", "Admin roles cannot be changed through this action.");
    }
    if (target.role !== "PATIENT" && target.role !== "DOCTOR") {
      throw new AppError(409, "ROLE_CHANGE_NOT_ALLOWED", "Only patient and doctor roles can be changed.");
    }

    const updated = await usersRepo.updateUserRoleById(userId, nextRole as UserRole, new Date());
    if (!updated) throw new AppError(404, "NOT_FOUND", "User not found.");
    await insertAuditLog({
      actorId: actor.id,
      action: "user.role_changed",
      targetType: "user",
      targetId: updated._id.toHexString(),
      metadata: { from: target.role, to: nextRole },
      createdAt: new Date(),
    });
    res.status(200).json({ user: toPublicUser(updated) });
  }) as RequestHandler,
);
