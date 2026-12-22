import type { Request, RequestHandler } from "express";
import { Router } from "express";

import { AppError } from "../../lib/http-error.js";
import { parseObjectIdParam } from "../../lib/object-id.js";
import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireEligibleDoctor } from "../../middleware/doctor-eligibility.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as reviewService from "./review.service.js";
import { validateReviewCreateInput } from "./review.validation.js";
import type { ReviewCreateInput } from "./review.validation.js";

function requireUser(req: Request): NonNullable<Request["authUser"]> {
  if (!req.authUser) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  return req.authUser;
}

export const appointmentReviewsRouter: Router = Router();

appointmentReviewsRouter.get("/:id/review", requireAuth, async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const review = await reviewService.getAppointmentReviewForViewer(user, appointmentId);
  res.status(200).json({ review });
});

appointmentReviewsRouter.post(
  "/:id/review",
  requireTrustedOrigin,
  requireAuth,
  requireRole("PATIENT"),
  validateReviewCreateInput,
  (async (req, res) => {
    const user = requireUser(req);
    const appointmentId = parseObjectIdParam(req.params.id);
    const input = res.locals.validatedBody as ReviewCreateInput;
    const review = await reviewService.createAppointmentReview(user, appointmentId, input);
    res.status(201).json({ review });
  }) as RequestHandler,
);

export const doctorFeedbackRouter: Router = Router();

doctorFeedbackRouter.get(
  "/reviews",
  requireAuth,
  requireRole("DOCTOR"),
  requireEligibleDoctor,
  async (req, res) => {
    const user = requireUser(req);
    const feedback = await reviewService.listDoctorFeedback(user);
    res.status(200).json(feedback);
  },
);
