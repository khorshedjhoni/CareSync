import Stripe from "stripe";

import { env, isStripeConfigured } from "../../config/env.js";
import { AppError } from "../../lib/http-error.js";

let stripeClient: Stripe | null = null;

export function getStripeClient(): Stripe {
  if (!isStripeConfigured() || !env.stripeSecretKey) {
    throw new AppError(
      503,
      "STRIPE_NOT_CONFIGURED",
      "Stripe payments are not configured right now.",
    );
  }

  if (!stripeClient) {
    stripeClient = new Stripe(env.stripeSecretKey);
  }

  return stripeClient;
}

export function getStripeWebhookSecret(): string {
  if (!env.stripeWebhookSecret) {
    throw new AppError(
      503,
      "STRIPE_NOT_CONFIGURED",
      "Stripe webhook verification is not configured right now.",
    );
  }

  return env.stripeWebhookSecret;
}

export type CheckoutSessionParams = {
  appointmentId: string;
  slotId: string;
  reservationId: string;
  patientId: string;
  doctorId: string;
  doctorName: string;
  amountMinor: number;
  currency: "bdt";
  expiresAtUnixSeconds: number;
  successUrl: string;
  cancelUrl: string;
  idempotencyKey: string;
};

export function buildCheckoutSessionCreateParams(
  params: CheckoutSessionParams,
): Stripe.Checkout.SessionCreateParams {
  return {
    mode: "payment",
    client_reference_id: params.appointmentId,
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
    expires_at: params.expiresAtUnixSeconds,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: params.currency,
          unit_amount: params.amountMinor,
          product_data: {
            name: `CareSync consultation with ${params.doctorName}`,
            description: `Appointment ${params.appointmentId}`,
          },
        },
      },
    ],
    metadata: {
      appointmentId: params.appointmentId,
      slotId: params.slotId,
      reservationId: params.reservationId,
      patientId: params.patientId,
      doctorId: params.doctorId,
    },
    payment_intent_data: {
      metadata: {
        appointmentId: params.appointmentId,
        slotId: params.slotId,
        reservationId: params.reservationId,
        patientId: params.patientId,
        doctorId: params.doctorId,
      },
    },
  };
}

export async function createCheckoutSession(
  params: CheckoutSessionParams,
): Promise<Stripe.Checkout.Session> {
  const stripe = getStripeClient();
  return stripe.checkout.sessions.create(buildCheckoutSessionCreateParams(params), {
    idempotencyKey: params.idempotencyKey,
  });
}

export async function retrieveCheckoutSession(
  sessionId: string,
): Promise<Stripe.Checkout.Session> {
  const stripe = getStripeClient();
  return stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent"],
  });
}

export async function expireCheckoutSession(
  sessionId: string,
): Promise<Stripe.Checkout.Session> {
  const stripe = getStripeClient();
  return stripe.checkout.sessions.expire(sessionId);
}

export function constructStripeWebhookEvent(
  payload: Buffer,
  signature: string,
): Stripe.Event {
  const stripe = getStripeClient();
  return stripe.webhooks.constructEvent(
    payload,
    signature,
    getStripeWebhookSecret(),
  );
}

export function getCheckoutSessionPaymentIntentId(
  session: Stripe.Checkout.Session,
): string | null {
  const paymentIntent = session.payment_intent;
  if (!paymentIntent) {
    return null;
  }

  if (typeof paymentIntent === "string") {
    return paymentIntent;
  }

  return paymentIntent.id;
}

export function isCheckoutSessionPaid(session: Stripe.Checkout.Session): boolean {
  return session.payment_status === "paid";
}

export function isCheckoutSessionExpired(
  session: Stripe.Checkout.Session,
): boolean {
  return session.status === "expired";
}

export function isCheckoutSessionOpen(session: Stripe.Checkout.Session): boolean {
  return session.status === "open";
}
