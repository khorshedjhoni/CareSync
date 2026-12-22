import express, { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as controller from "./doctor-verification.controller.js";
import {
  MAX_LICENSE_DOCUMENT_BYTES,
  validateDoctorApplicationInput,
  validateLicenseDocumentInput,
} from "./doctor-verification.validation.js";

export const doctorVerificationRouter: Router = Router();

doctorVerificationRouter.get(
  "/application",
  requireAuth,
  requireRole("DOCTOR"),
  controller.getMyApplicationHandler,
);

doctorVerificationRouter.put(
  "/application",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  validateDoctorApplicationInput,
  controller.saveMyApplicationHandler,
);

doctorVerificationRouter.post(
  "/application/submit",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  controller.submitMyApplicationHandler,
);

doctorVerificationRouter.get(
  "/application/documents",
  requireAuth,
  requireRole("DOCTOR"),
  controller.listMyLicenseDocumentsHandler,
);

doctorVerificationRouter.post(
  "/application/documents",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  express.raw({
    type: ["application/pdf", "image/jpeg", "image/png"],
    limit: MAX_LICENSE_DOCUMENT_BYTES,
  }),
  validateLicenseDocumentInput,
  controller.uploadLicenseDocumentHandler,
);

doctorVerificationRouter.get(
  "/application/documents/:documentId",
  requireAuth,
  requireRole("DOCTOR", "ADMIN"),
  controller.getLicenseDocumentHandler,
);
