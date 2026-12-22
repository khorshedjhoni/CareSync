import type { Request, RequestHandler } from "express";

import { AppError } from "../../lib/http-error.js";
import { parseObjectIdParam } from "../../lib/object-id.js";
import * as paymentService from "./payment.service.js";

function requireUser(req: Request): NonNullable<Request["authUser"]> {
  if (!req.authUser) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  return req.authUser;
}

export const startCheckoutHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.appointmentId);
  const result = await paymentService.startCheckoutForAppointment(user, appointmentId);
  res.status(200).json(result);
};

export const getPaymentStatusHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.appointmentId);
  const sessionId =
    typeof req.query.session_id === "string" ? req.query.session_id : null;
  const result = await paymentService.getPaymentStatusForViewer(
    user,
    appointmentId,
    sessionId,
  );
  res.status(200).json(result);
};

export const stripeWebhookHandler: RequestHandler = async (req, res) => {
  const signature = req.header("stripe-signature");
  const payload = req.body;

  if (!Buffer.isBuffer(payload)) {
    throw new AppError(
      400,
      "INVALID_WEBHOOK_PAYLOAD",
      "Stripe webhook payload must be raw bytes.",
    );
  }

  const result = await paymentService.handleStripeWebhook(payload, signature);
  res.status(200).json(result);
};
