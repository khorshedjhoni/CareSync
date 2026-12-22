import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireEligibleDoctor } from "../../middleware/doctor-eligibility.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as controller from "./clinical.controller.js";
import { validateConsultationNoteInput, validatePrescriptionInput } from "./clinical.validation.js";

export const clinicalRouter: Router = Router();

clinicalRouter.get("/:id/consultation-note", requireAuth, controller.getConsultationNoteHandler);
clinicalRouter.put(
  "/:id/consultation-note",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  validateConsultationNoteInput,
  controller.putConsultationNoteHandler,
);
clinicalRouter.get("/:id/consultation-note/pdf", requireAuth, controller.getConsultationNotePdfHandler);

clinicalRouter.get("/:id/prescription", requireAuth, controller.getPrescriptionHandler);
clinicalRouter.put(
  "/:id/prescription",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  validatePrescriptionInput,
  controller.putPrescriptionHandler,
);
clinicalRouter.get("/:id/prescription/pdf", requireAuth, controller.getPrescriptionPdfHandler);
