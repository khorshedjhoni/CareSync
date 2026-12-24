import type { Request, RequestHandler } from "express";
import { Router } from "express";
import { ObjectId } from "mongodb";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import { AppError } from "../../lib/http-error.js";
import { parseObjectIdParam } from "../../lib/object-id.js";
import { ensurePlainObject, rejectUnknownFields, validationError } from "../users/user.validation.js";
import { insertAuditLog } from "../audit/audit.repository.js";
import type {
  ConditionDocument,
  DepartmentDocument,
} from "../taxonomy/taxonomy.types.js";
import {
  findConditions,
  findDepartmentById,
  findConditionById,
  findDepartments,
  insertCondition,
  insertDepartment,
  updateConditionById,
  updateDepartmentById,
  deleteConditionById,
  deleteDepartmentById,
} from "../taxonomy/taxonomy.repository.js";
import { getDatabase } from "../../db/mongo.js";

function requireUser(req: Request): NonNullable<Request["authUser"]> {
  if (!req.authUser) throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  return req.authUser;
}

function asString(value: unknown, field: string, required = true): string {
  if (typeof value !== "string") {
    if (!required && (value === undefined || value === null)) return "";
    throw validationError(`${field} is required.`, field);
  }
  const trimmed = value.trim();
  if (!trimmed && required) throw validationError(`${field} is required.`, field);
  return trimmed;
}

function asBool(value: unknown, field: string, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") throw validationError(`${field} must be true or false.`, field);
  return value;
}

function asInt(value: unknown, field: string, fallback: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw validationError(`${field} must be a non-negative integer.`, field);
  }
  return value;
}

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function parseDepartmentInput(value: unknown) {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, ["name", "slug", "description", "active", "ordering"]);
  const name = asString(input.name, "name");
  const slug = slugify(asString(input.slug ?? name, "slug"));
  if (!slug) throw validationError("Slug is required.", "slug");
  const description = asString(input.description ?? "", "description", false);
  const active = asBool(input.active, "active", true);
  const ordering = asInt(input.ordering, "ordering", 0);
  return { name, slug, description, active, ordering };
}

function parseConditionInput(value: unknown) {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, ["name", "slug", "description", "active", "ordering", "departmentId"]);
  const name = asString(input.name, "name");
  const slug = slugify(asString(input.slug ?? name, "slug"));
  if (!slug) throw validationError("Slug is required.", "slug");
  const description = asString(input.description ?? "", "description", false);
  const active = asBool(input.active, "active", true);
  const ordering = asInt(input.ordering, "ordering", 0);
  const departmentIdRaw = input.departmentId;
  if (typeof departmentIdRaw !== "string" || !ObjectId.isValid(departmentIdRaw)) {
    throw validationError("A valid departmentId is required.", "departmentId");
  }
  return { name, slug, description, active, ordering, departmentId: new ObjectId(departmentIdRaw) };
}

function parseDepartmentUpdate(
  value: unknown,
): Partial<
  Pick<DepartmentDocument, "name" | "slug" | "description" | "active" | "ordering">
> {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, [
    "name",
    "slug",
    "description",
    "active",
    "ordering",
  ]);
  const updates: Partial<
    Pick<DepartmentDocument, "name" | "slug" | "description" | "active" | "ordering">
  > = {};

  if (Object.hasOwn(input, "name")) {
    updates.name = asString(input.name, "name");
  }
  if (Object.hasOwn(input, "slug")) {
    const slug = slugify(asString(input.slug, "slug"));
    if (!slug) throw validationError("Slug is required.", "slug");
    updates.slug = slug;
  }
  if (Object.hasOwn(input, "description")) {
    updates.description = asString(input.description, "description", false);
  }
  if (Object.hasOwn(input, "active")) {
    updates.active = asBool(input.active, "active", true);
  }
  if (Object.hasOwn(input, "ordering")) {
    updates.ordering = asInt(input.ordering, "ordering", 0);
  }
  if (Object.keys(updates).length === 0) {
    throw validationError("Provide at least one field to update.");
  }
  return updates;
}

function parseConditionUpdate(
  value: unknown,
): Partial<
  Pick<
    ConditionDocument,
    "name" | "slug" | "description" | "active" | "ordering" | "departmentId"
  >
> {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, [
    "name",
    "slug",
    "description",
    "active",
    "ordering",
    "departmentId",
  ]);
  const updates: Partial<
    Pick<
      ConditionDocument,
      "name" | "slug" | "description" | "active" | "ordering" | "departmentId"
    >
  > = {};

  if (Object.hasOwn(input, "name")) {
    updates.name = asString(input.name, "name");
  }
  if (Object.hasOwn(input, "slug")) {
    const slug = slugify(asString(input.slug, "slug"));
    if (!slug) throw validationError("Slug is required.", "slug");
    updates.slug = slug;
  }
  if (Object.hasOwn(input, "description")) {
    updates.description = asString(input.description, "description", false);
  }
  if (Object.hasOwn(input, "active")) {
    updates.active = asBool(input.active, "active", true);
  }
  if (Object.hasOwn(input, "ordering")) {
    updates.ordering = asInt(input.ordering, "ordering", 0);
  }
  if (Object.hasOwn(input, "departmentId")) {
    const departmentIdRaw = input.departmentId;
    if (
      typeof departmentIdRaw !== "string" ||
      !ObjectId.isValid(departmentIdRaw)
    ) {
      throw validationError(
        "A valid departmentId is required.",
        "departmentId",
      );
    }
    updates.departmentId = new ObjectId(departmentIdRaw);
  }
  if (Object.keys(updates).length === 0) {
    throw validationError("Provide at least one field to update.");
  }
  return updates;
}

export const adminTaxonomyRouter: Router = Router();

adminTaxonomyRouter.get("/departments", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  const departments = await findDepartments();
  res.status(200).json({ departments: departments.map((d) => ({ id: d._id.toHexString(), name: d.name, slug: d.slug, description: d.description, active: d.active, ordering: d.ordering })) });
});

adminTaxonomyRouter.post("/departments", requireTrustedOrigin, requireAuth, requireRole("ADMIN"), (async (req, res) => {
  const actor = requireUser(req);
  const input = parseDepartmentInput(req.body);
  const now = new Date();
  const created = await insertDepartment({ ...input, createdAt: now, updatedAt: now });
  await insertAuditLog({ actorId: actor.id, action: "department.created", targetType: "department", targetId: created._id.toHexString(), metadata: { name: created.name, slug: created.slug }, createdAt: now });
  res.status(201).json({ department: { id: created._id.toHexString(), name: created.name, slug: created.slug, description: created.description, active: created.active, ordering: created.ordering } });
}) as RequestHandler);

adminTaxonomyRouter.put("/departments/:id", requireTrustedOrigin, requireAuth, requireRole("ADMIN"), (async (req, res) => {
  const actor = requireUser(req);
  const id = parseObjectIdParam(req.params.id);
  const input = parseDepartmentUpdate(req.body);
  const updated = await updateDepartmentById(id, { ...input, updatedAt: new Date() });
  if (!updated) throw new AppError(404, "NOT_FOUND", "Department not found.");
  await insertAuditLog({ actorId: actor.id, action: "department.updated", targetType: "department", targetId: updated._id.toHexString(), metadata: { name: updated.name, active: updated.active }, createdAt: new Date() });
  res.status(200).json({ department: { id: updated._id.toHexString(), name: updated.name, slug: updated.slug, description: updated.description, active: updated.active, ordering: updated.ordering } });
}) as RequestHandler);

adminTaxonomyRouter.delete("/departments/:id", requireTrustedOrigin, requireAuth, requireRole("ADMIN"), (async (req, res) => {
  const actor = requireUser(req);
  const id = parseObjectIdParam(req.params.id);
  const existing = await findDepartmentById(id);
  if (!existing) throw new AppError(404, "NOT_FOUND", "Department not found.");

  const db = await getDatabase();
  const conditionRef = await db.collection("conditions").findOne({ departmentId: id }, { projection: { _id: 1 } });
  const doctorRef = await db.collection("users").findOne(
    { role: "DOCTOR", "doctorApplication.details.specialtyOrDepartment": existing.name },
    { projection: { _id: 1 } },
  );
  const appointmentRef = await db.collection("appointments").findOne(
    { doctorSpecialtyOrDepartment: existing.name },
    { projection: { _id: 1 } },
  );
  if (conditionRef || doctorRef || appointmentRef) {
    throw new AppError(409, "TAXONOMY_IN_USE", "This department is referenced by existing records. Deactivate it instead of deleting it.");
  }

  await deleteDepartmentById(id);
  await insertAuditLog({ actorId: actor.id, action: "department.deleted", targetType: "department", targetId: id.toHexString(), metadata: { name: existing.name }, createdAt: new Date() });
  res.status(200).json({ ok: true });
}) as RequestHandler);

adminTaxonomyRouter.get("/conditions", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  const conditions = await findConditions();
  res.status(200).json({ conditions: conditions.map((c) => ({ id: c._id.toHexString(), name: c.name, slug: c.slug, description: c.description, active: c.active, ordering: c.ordering, departmentId: c.departmentId ? c.departmentId.toHexString() : "" })) });
});

adminTaxonomyRouter.post("/conditions", requireTrustedOrigin, requireAuth, requireRole("ADMIN"), (async (req, res) => {
  const actor = requireUser(req);
  const input = parseConditionInput(req.body);
  const department = await findDepartmentById(input.departmentId);
  if (!department) throw new AppError(400, "INVALID_INPUT", "departmentId does not reference an existing department.");
  const now = new Date();
  const created = await insertCondition({ ...input, createdAt: now, updatedAt: now });
  await insertAuditLog({ actorId: actor.id, action: "condition.created", targetType: "condition", targetId: created._id.toHexString(), metadata: { name: created.name, departmentId: created.departmentId ? created.departmentId.toHexString() : "" }, createdAt: now });
  res.status(201).json({ condition: { id: created._id.toHexString(), name: created.name, slug: created.slug, description: created.description, active: created.active, ordering: created.ordering, departmentId: created.departmentId ? created.departmentId.toHexString() : "" } });
}) as RequestHandler);

adminTaxonomyRouter.put("/conditions/:id", requireTrustedOrigin, requireAuth, requireRole("ADMIN"), (async (req, res) => {
  const actor = requireUser(req);
  const id = parseObjectIdParam(req.params.id);
  const input = parseConditionUpdate(req.body);
  if (input.departmentId) {
    const department = await findDepartmentById(input.departmentId);
    if (!department) throw new AppError(400, "INVALID_INPUT", "departmentId does not reference an existing department.");
  }
  const updated = await updateConditionById(id, { ...input, updatedAt: new Date() });
  if (!updated) throw new AppError(404, "NOT_FOUND", "Condition not found.");
  await insertAuditLog({ actorId: actor.id, action: "condition.updated", targetType: "condition", targetId: updated._id.toHexString(), metadata: { name: updated.name, active: updated.active }, createdAt: new Date() });
  res.status(200).json({ condition: { id: updated._id.toHexString(), name: updated.name, slug: updated.slug, description: updated.description, active: updated.active, ordering: updated.ordering, departmentId: updated.departmentId ? updated.departmentId.toHexString() : "" } });
}) as RequestHandler);

adminTaxonomyRouter.delete("/conditions/:id", requireTrustedOrigin, requireAuth, requireRole("ADMIN"), (async (req, res) => {
  const actor = requireUser(req);
  const id = parseObjectIdParam(req.params.id);
  const existing = await findConditionById(id);
  if (!existing) throw new AppError(404, "NOT_FOUND", "Condition not found.");

  const db = await getDatabase();
  // Conditions are not currently referenced by ObjectId in other records, but block deletion
  // if any doctor application/profile text references this condition name.
  const doctorRef = await db.collection("users").findOne(
    { role: "DOCTOR", "doctorApplication.details.specialtyOrDepartment": existing.name },
    { projection: { _id: 1 } },
  );
  if (doctorRef) {
    throw new AppError(409, "TAXONOMY_IN_USE", "This condition is referenced by existing records. Deactivate it instead of deleting it.");
  }

  await deleteConditionById(id);
  await insertAuditLog({ actorId: actor.id, action: "condition.deleted", targetType: "condition", targetId: id.toHexString(), metadata: { name: existing.name }, createdAt: new Date() });
  res.status(200).json({ ok: true });
}) as RequestHandler);
