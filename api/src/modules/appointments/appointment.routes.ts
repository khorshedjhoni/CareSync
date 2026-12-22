import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireEligibleDoctor } from "../../middleware/doctor-eligibility.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as controller from "./appointment.controller.js";
import {
  validateAppointmentAttendanceInput,
  validateAppointmentCreateInput,
} from "./appointment.validation.js";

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

appointmentsRouter.post(
  "/:id/start",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  controller.startAppointmentHandler,
);

appointmentsRouter.post(
  "/:id/complete",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  controller.completeAppointmentHandler,
);

appointmentsRouter.patch(
  "/:id/attendance",
  requireTrustedOrigin,
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  validateAppointmentAttendanceInput,
  controller.markAttendanceHandler,
);

appointmentsRouter.get("/:id", requireAuth, controller.getAppointmentHandler);

export const doctorQueueRouter: Router = Router();

doctorQueueRouter.get(
  "/queue",
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  controller.getDoctorQueueHandler,
);
