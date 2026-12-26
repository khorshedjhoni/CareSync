import express from "express";

import { isProduction } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { protectCookieMutations } from "./middleware/origin.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { appointmentsRouter, doctorQueueRouter } from "./modules/appointments/appointment.routes.js";
import { clinicalRouter } from "./modules/clinical/clinical.routes.js";
import { appointmentReviewsRouter, doctorFeedbackRouter } from "./modules/reviews/review.routes.js";
import { googleOAuthRouter } from "./modules/google-oauth/google-oauth.routes.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { contactRouter } from "./modules/contact/contact.routes.js";
import { publicConfigRouter } from "./modules/public-config/public-config.routes.js";
import { publicHomeRouter } from "./modules/public-config/public-home.routes.js";
import { profileRouter } from "./modules/profile/profile.routes.js";
import { doctorVerificationAdminRouter } from "./modules/doctor-verification/doctor-verification.admin.routes.js";
import { doctorVerificationRouter } from "./modules/doctor-verification/doctor-verification.routes.js";
import { publicDoctorSlotsRouter, slotsRouter } from "./modules/slots/slot.routes.js";
import { doctorDiscoveryRouter } from "./modules/doctors/doctor-discovery.routes.js";
import { paymentsRouter, stripeWebhookRouter } from "./modules/payments/payment.routes.js";
import { taxonomyRouter } from "./modules/taxonomy/taxonomy.routes.js";
import { adminAnalyticsRouter, analyticsRouter } from "./modules/analytics/analytics.routes.js";
import { adminUsersRouter } from "./modules/admin/admin-users.routes.js";
import { adminAuditRouter } from "./modules/admin/admin-audit.routes.js";
import { adminTicketsRouter } from "./modules/admin/admin-tickets.routes.js";
import { adminTaxonomyRouter } from "./modules/admin/admin-taxonomy.routes.js";
import { adminOperationsRouter } from "./modules/admin/admin-operations.routes.js";
import { aiRouter } from "./modules/ai/ai.routes.js";

const defaultJsonParser = express.json({ limit: "1mb" });

export function createApp(): express.Express {
  const app = express();

  app.disable("x-powered-by");
  app.set("trust proxy", isProduction() ? 1 : false);

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.use(protectCookieMutations);

  app.use(
    "/api/webhooks/stripe",
    express.raw({ type: "application/json", limit: "1mb" }),
    stripeWebhookRouter,
  );

  app.use((req, res, next) => {
    if (
      req.method === "POST" &&
      (req.path === "/api/profile/avatar" || req.path === "/api/profile/avatar/")
    ) {
      next();
      return;
    }

    if (
      req.method === "POST" &&
      (req.path === "/api/webhooks/stripe" || req.path === "/api/webhooks/stripe/")
    ) {
      next();
      return;
    }

    defaultJsonParser(req, res, next);
  });

  app.get("/", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      service: "CareSync API",
      status: "ok",
      health: "/api/health",
    });
  });

  app.use("/api/health", healthRouter);
  app.use("/api/auth/google", googleOAuthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/profile", profileRouter);
  app.use("/api", taxonomyRouter);
  app.use("/api", contactRouter);
  app.use("/api/public/config", publicConfigRouter);
  app.use("/api/public", publicHomeRouter);
  app.use("/api/ai", aiRouter);
  app.use("/api/doctor", doctorVerificationRouter);
  app.use("/api/doctor", doctorQueueRouter);
  app.use("/api/doctor", doctorFeedbackRouter);
  app.use("/api/slots", slotsRouter);
  app.use("/api/appointments", clinicalRouter);
  app.use("/api/appointments", appointmentReviewsRouter);
  app.use("/api/appointments", appointmentsRouter);
  app.use("/api/analytics", analyticsRouter);
  app.use("/api/payments", paymentsRouter);
  app.use("/api/doctors", doctorDiscoveryRouter);
  app.use("/api/doctors", publicDoctorSlotsRouter);
  app.use("/api/admin", doctorVerificationAdminRouter);
  app.use("/api/admin", adminAnalyticsRouter);
  app.use("/api/admin", adminUsersRouter);
  app.use("/api/admin", adminOperationsRouter);
  app.use("/api/admin", adminTicketsRouter);
  app.use("/api/admin", adminTaxonomyRouter);
  app.use("/api/admin", adminAuditRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;



