import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as controller from "./doctor-verification.admin.controller.js";
import {
  validateRejectFeedbackInput,
  validateVerificationBadgeInput,
} from "./doctor-verification.validation.js";

export const doctorVerificationAdminRouter: Router = Router();

doctorVerificationAdminRouter.get(
  "/doctor-applications",
  requireAuth,
  requireRole("ADMIN"),
  controller.listSubmittedApplicationsHandler,
);

doctorVerificationAdminRouter.get(
  "/doctor-applications/:userId",
  requireAuth,
  requireRole("ADMIN"),
  controller.getDoctorApplicationHandler,
);

doctorVerificationAdminRouter.put(
  "/doctor-applications/:userId/approve",
  requireTrustedOrigin,
  requireAuth,
  requireRole("ADMIN"),
  controller.approveDoctorApplicationHandler,
);

doctorVerificationAdminRouter.put(
  "/doctor-applications/:userId/reject",
  requireTrustedOrigin,
  requireAuth,
  requireRole("ADMIN"),
  validateRejectFeedbackInput,
  controller.rejectDoctorApplicationHandler,
);

doctorVerificationAdminRouter.get(
  "/doctor-applications/:userId/documents",
  requireAuth,
  requireRole("ADMIN"),
  controller.listDoctorDocumentsHandler,
);

doctorVerificationAdminRouter.get(
  "/doctor-applications/:userId/documents/:documentId",
  requireAuth,
  requireRole("ADMIN"),
  controller.getDoctorDocumentHandler,
);

doctorVerificationAdminRouter.put(
  "/users/:userId/verification-badge",
  requireTrustedOrigin,
  requireAuth,
  requireRole("ADMIN"),
  validateVerificationBadgeInput,
  controller.setVerificationBadgeHandler,
);
