import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireEligibleDoctor } from "../../middleware/doctor-eligibility.js";
import { AppError } from "../../lib/http-error.js";
import type { Request } from "express";
import * as analyticsService from "./analytics.service.js";

function requireUser(req: Request): NonNullable<Request["authUser"]> {
  if (!req.authUser) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  return req.authUser;
}

export const analyticsRouter: Router = Router();

analyticsRouter.get("/operator", requireAuth, requireRole("DOCTOR"), requireEligibleDoctor, async (req, res) => {
  const user = requireUser(req);
  const analytics = await analyticsService.getDoctorAnalytics(user);
  res.status(200).json({ analytics });
});

export const adminAnalyticsRouter: Router = Router();

adminAnalyticsRouter.get("/analytics", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const user = requireUser(req);
  const analytics = await analyticsService.getAdminAnalytics(user);
  res.status(200).json({ analytics });
});
