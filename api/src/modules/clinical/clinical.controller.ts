import type { Request, RequestHandler } from "express";

import { AppError } from "../../lib/http-error.js";
import { parseObjectIdParam } from "../../lib/object-id.js";
import * as clinicalService from "./clinical.service.js";
import type { ConsultationNoteInput, PrescriptionInput } from "./clinical.validation.js";

function requireUser(req: Request): NonNullable<Request["authUser"]> {
  if (!req.authUser) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  return req.authUser;
}

export const getConsultationNoteHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const consultationNote = await clinicalService.getConsultationNoteForViewer(user, appointmentId);
  res.status(200).json({ consultationNote });
};

export const putConsultationNoteHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const input = res.locals.validatedBody as ConsultationNoteInput;
  const consultationNote = await clinicalService.upsertConsultationNoteForDoctor(user, appointmentId, input);
  res.status(200).json({ consultationNote });
};

export const getPrescriptionHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const prescription = await clinicalService.getPrescriptionForViewer(user, appointmentId);
  res.status(200).json({ prescription });
};

export const putPrescriptionHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const input = res.locals.validatedBody as PrescriptionInput;
  const prescription = await clinicalService.upsertPrescriptionForDoctor(user, appointmentId, input);
  res.status(200).json({ prescription });
};

export const getConsultationNotePdfHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const file = await clinicalService.getConsultationNotePdf(user, appointmentId);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
  res.status(200).send(Buffer.from(file.bytes));
};

export const getPrescriptionPdfHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const file = await clinicalService.getPrescriptionPdf(user, appointmentId);
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${file.filename}"`);
  res.status(200).send(Buffer.from(file.bytes));
};
