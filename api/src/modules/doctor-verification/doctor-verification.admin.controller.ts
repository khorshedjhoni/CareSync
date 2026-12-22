import type { RequestHandler } from "express";

import { AppError } from "../../lib/http-error.js";
import { parseObjectIdParam } from "../../lib/object-id.js";
import * as doctorVerificationService from "./doctor-verification.service.js";
import * as doctorVerificationDocumentsService from "./doctor-verification.documents.service.js";
import {
  requireAuthenticatedUser,
  sendLicenseDocument,
} from "./doctor-verification.document-response.js";
import type { VerificationBadgeInput } from "./doctor-verification.validation.js";

export const listSubmittedApplicationsHandler: RequestHandler = async (
  _req,
  res,
) => {
  const applications = await doctorVerificationService.listSubmittedApplications();
  res.status(200).json({
    applications: applications.map((item) => ({
      userId: item.userId.toHexString(),
      name: item.name,
      email: item.email,
      application: item.application,
      badge: item.badge,
    })),
  });
};

export const getDoctorApplicationHandler: RequestHandler = async (req, res) => {
  const userId = parseObjectIdParam(req.params.userId);
  const application = await doctorVerificationService.getApplicationByUserId(
    userId,
  );
  if (!application) {
    throw new AppError(404, "NOT_FOUND", "This doctor has no application.");
  }

  res.status(200).json({ application });
};

export const approveDoctorApplicationHandler: RequestHandler = async (
  req,
  res,
) => {
  const admin = requireAuthenticatedUser(req);
  const userId = parseObjectIdParam(req.params.userId);
  const application = await doctorVerificationService.approveApplication(
    userId,
    admin.id,
  );
  res.status(200).json({ application });
};

export const rejectDoctorApplicationHandler: RequestHandler = async (
  req,
  res,
) => {
  const admin = requireAuthenticatedUser(req);
  const userId = parseObjectIdParam(req.params.userId);
  const input = res.locals.validatedBody as { feedback: string };
  const application = await doctorVerificationService.rejectApplication(
    userId,
    input.feedback,
    admin.id,
  );
  res.status(200).json({ application });
};

export const setVerificationBadgeHandler: RequestHandler = async (
  req,
  res,
) => {
  const admin = requireAuthenticatedUser(req);
  const userId = parseObjectIdParam(req.params.userId);
  const input = res.locals.validatedBody as VerificationBadgeInput;
  const badge = await doctorVerificationService.setVerificationBadge(
    userId,
    input.status,
    admin.id,
  );
  res.status(200).json({ badge });
};

export const listDoctorDocumentsHandler: RequestHandler = async (req, res) => {
  const userId = parseObjectIdParam(req.params.userId);
  const documents =
    await doctorVerificationDocumentsService.listLicenseDocumentsForReview(
      userId,
    );
  res.status(200).json({ documents });
};

export const getDoctorDocumentHandler: RequestHandler = async (req, res) => {
  const admin = requireAuthenticatedUser(req);
  const userId = parseObjectIdParam(req.params.userId);
  const documentId = parseObjectIdParam(req.params.documentId);
  const record =
    await doctorVerificationDocumentsService.getLicenseDocumentForAccess(
      documentId,
      { id: admin.id, role: admin.role },
    );

  if (record.ownerId !== userId.toHexString()) {
    throw new AppError(
      404,
      "NOT_FOUND",
      "This license document does not exist.",
    );
  }

  await sendLicenseDocument(res, record);
};
