import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireEligibleDoctor } from "../../middleware/doctor-eligibility.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as controller from "./slot.controller.js";
import {
  validateSlotCreateInput,
  validateSlotUpdateInput,
} from "./slot.validation.js";

export const slotsRouter: Router = Router();

slotsRouter.get(
  "/",
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  controller.listMySlotsHandler,
);

slotsRouter.post(
  "/",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  validateSlotCreateInput,
  controller.createSlotHandler,
);

slotsRouter.patch(
  "/:id",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  validateSlotUpdateInput,
  controller.updateSlotHandler,
);

slotsRouter.delete(
  "/:id",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  controller.deleteSlotHandler,
);

export const publicDoctorSlotsRouter: Router = Router();

publicDoctorSlotsRouter.get("/:id/slots", controller.getPublicDoctorSlotsHandler);
