import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as controller from "./appointment.controller.js";
import { validateAppointmentCreateInput } from "./appointment.validation.js";

export const appointmentsRouter: Router = Router();

appointmentsRouter.post(
  "/",
  requireTrustedOrigin,
  requireAuth,
  requireRole("PATIENT"),
  validateAppointmentCreateInput,
  controller.createAppointmentHandler,
);

appointmentsRouter.get(
  "/",
  requireAuth,
  requireRole("PATIENT"),
  controller.listMyAppointmentsHandler,
);

appointmentsRouter.post(
  "/:id/cancel",
  requireTrustedOrigin,
  requireAuth,
  requireRole("PATIENT"),
  controller.cancelAppointmentHandler,
);

appointmentsRouter.get("/:id", requireAuth, controller.getAppointmentHandler);
