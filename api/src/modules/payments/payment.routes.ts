import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as controller from "./payment.controller.js";

export const paymentsRouter: Router = Router();

paymentsRouter.post(
  "/checkout/:appointmentId",
  requireTrustedOrigin,
  requireAuth,
  requireRole("PATIENT"),
  controller.startCheckoutHandler,
);

paymentsRouter.get(
  "/status/:appointmentId",
  requireAuth,
  requireRole("PATIENT"),
  controller.getPaymentStatusHandler,
);

export const stripeWebhookRouter: Router = Router();
stripeWebhookRouter.post("/", controller.stripeWebhookHandler);
