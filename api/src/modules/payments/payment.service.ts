import { createHash } from "node:crypto";

import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import { ObjectId, type ClientSession } from "mongodb";
import type Stripe from "stripe";

import { env } from "../../config/env.js";
import { getDatabase } from "../../db/mongo.js";
import { runInTransaction } from "../../db/transactions.js";
import { AppError } from "../../lib/http-error.js";
import { getErrorCode } from "../../lib/mongo-errors.js";
import * as appointmentRepository from "../appointments/appointment.repository.js";
import { releaseExpiredHolds } from "../appointments/appointment.cleanup.js";
import type { AppointmentRecord } from "../appointments/appointment.types.js";
import { findUserById } from "../users/users.repository.js";
import type { AuthenticatedUser } from "../users/user.types.js";
import * as paymentRepository from "./payment.repository.js";
import type {
  CheckoutStartResult,
  PaymentAttemptRecord,
  PaymentAttemptView,
  PaymentHistoryItem,
  PaymentStatusView,
} from "./payment.types.js";
import {
  constructStripeWebhookEvent,
  createCheckoutSession,
  expireCheckoutSession,
  getCheckoutSessionPaymentIntentId,
  isCheckoutSessionExpired,
  isCheckoutSessionOpen,
  isCheckoutSessionPaid,
  retrieveCheckoutSession,
} from "./stripe.js";

const UNCERTAIN_MANUAL_REVIEW_AFTER_MS = 24 * 60 * 60 * 1000;
// Stripe requires expires_at >= 30 minutes from now. The slot hold is 31 minutes
// from reservation, so checkout must start while the synchronized hold timestamp
// is still at least 30 minutes in the future.
const MIN_CHECKOUT_WINDOW_MS = 30 * 60 * 1000;

function isTransactionUnsupportedError(error: unknown): boolean {
  return getErrorCode(error) === 20;
}

async function runMaybeTransaction<T>(
  work: (session: ClientSession | undefined) => Promise<T>,
): Promise<T> {
  try {
    return await runInTransaction(async (session) => work(session));
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      return work(undefined);
    }
    throw error;
  }
}

function toPaymentAttemptView(record: PaymentAttemptRecord): PaymentAttemptView {
  return {
    id: record._id.toHexString(),
    appointmentId: record.appointmentId.toHexString(),
    slotId: record.slotId.toHexString(),
    reservationId: record.reservationId,
    amountMinor: record.amountMinor,
    currency: record.currency,
    status: record.status,
    reconciliationState: record.reconciliationState,
    stripeSessionId: record.stripeSessionId,
    checkoutUrl: record.stripeCheckoutUrl,
    stripeExpiresAt: record.stripeExpiresAt
      ? record.stripeExpiresAt.toISOString()
      : null,
    holdExpiresAt: record.holdExpiresAt.toISOString(),
    failureReason: record.failureReason,
    manualReviewReason: record.manualReviewReason,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    paidAt: record.paidAt ? record.paidAt.toISOString() : null,
    expiredAt: record.expiredAt ? record.expiredAt.toISOString() : null,
  };
}

function assertPatientOwner(
  viewer: AuthenticatedUser,
  appointment: AppointmentRecord,
): void {
  if (viewer.role !== "PATIENT" || !appointment.patientId.equals(viewer.id)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not have permission to access this payment.",
    );
  }
}

function buildCheckoutUrls(appointmentId: string): {
  successUrl: string;
  cancelUrl: string;
  failUrl: string;
} {
  const origin = env.appOrigin.replace(/\/$/, "");
  const encodedId = encodeURIComponent(appointmentId);
  return {
    successUrl: `${origin}/payment/success?appointmentId=${encodedId}&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${origin}/payment/cancel?appointmentId=${encodedId}`,
    failUrl: `${origin}/payment/fail?appointmentId=${encodedId}`,
  };
}

function makeIdempotencyKey(attempt: PaymentAttemptRecord): string {
  const raw = [
    attempt.appointmentId.toHexString(),
    attempt.reservationId,
    attempt.amountMinor.toString(),
    attempt.currency,
    attempt.holdExpiresAt.toISOString(),
  ].join("|");
  const digest = createHash("sha256").update(raw).digest("hex").slice(0, 24);
  return `caresync_${attempt._id.toHexString()}_${digest}`;
}

function canReuseCheckout(
  attempt: PaymentAttemptRecord,
  appointment: AppointmentRecord,
  now: Date,
): boolean {
  return (
    attempt.stripeSessionId !== null &&
    attempt.stripeCheckoutUrl !== null &&
    attempt.status === "checkout_session_created" &&
    attempt.reservationId === appointment.reservationId &&
    attempt.amountMinor === appointment.feeMinor &&
    attempt.currency === appointment.currency &&
    attempt.holdExpiresAt.getTime() === appointment.holdExpiresAt.getTime() &&
    appointment.status === "Pending" &&
    appointment.paymentStatus === "Unpaid" &&
    appointment.holdExpiresAt.getTime() > now.getTime() + MIN_CHECKOUT_WINDOW_MS &&
    (attempt.stripeExpiresAt?.getTime() ?? 0) > now.getTime() + MIN_CHECKOUT_WINDOW_MS
  );
}

function shouldMarkManualReview(attempt: PaymentAttemptRecord, now: Date): boolean {
  if (attempt.status === "succeeded" || attempt.status === "expired") {
    return false;
  }

  if (attempt.stripeSessionId) {
    return false;
  }

  if (!attempt.sessionCreationStartedAt) {
    return false;
  }

  return (
    now.getTime() - attempt.sessionCreationStartedAt.getTime() >=
    UNCERTAIN_MANUAL_REVIEW_AFTER_MS
  );
}

function assertStripeSessionMatchesAttempt(
  session: Stripe.Checkout.Session,
  attempt: PaymentAttemptRecord,
): void {
  const metadata = session.metadata ?? {};
  const appointmentId = metadata.appointmentId;
  const slotId = metadata.slotId;
  const reservationId = metadata.reservationId;
  const patientId = metadata.patientId;
  const doctorId = metadata.doctorId;

  if (
    appointmentId !== attempt.appointmentId.toHexString() ||
    slotId !== attempt.slotId.toHexString() ||
    reservationId !== attempt.reservationId ||
    patientId !== attempt.patientId.toHexString() ||
    doctorId !== attempt.doctorId.toHexString()
  ) {
    throw new AppError(
      409,
      "PAYMENT_VERIFICATION_FAILED",
      "The Stripe session does not match this booking.",
    );
  }

  if (session.currency?.toLowerCase() !== attempt.currency.toLowerCase()) {
    throw new AppError(
      409,
      "PAYMENT_VERIFICATION_FAILED",
      "The Stripe session currency does not match this booking.",
    );
  }

  if ((session.amount_total ?? -1) !== attempt.amountMinor) {
    throw new AppError(
      409,
      "PAYMENT_VERIFICATION_FAILED",
      "The Stripe session amount does not match this booking.",
    );
  }
}

async function markAttemptManualReview(
  attemptId: ObjectId,
  reason: string,
): Promise<PaymentAttemptRecord | null> {
  return paymentRepository.updatePaymentAttemptById(attemptId, {
    status: "uncertain",
    reconciliationState: "manual_review",
    manualReviewReason: reason,
    updatedAt: new Date(),
  });
}

async function markAppointmentPaidFromAttempt(
  attempt: PaymentAttemptRecord,
  session: Stripe.Checkout.Session,
  source: { eventId?: string; eventType?: string },
): Promise<PaymentAttemptRecord | null> {
  const now = new Date();
  const paymentIntentId = getCheckoutSessionPaymentIntentId(session);

  return runMaybeTransaction(async (dbSession) => {
    const currentAppointment = await appointmentRepository.findAppointmentById(
      attempt.appointmentId,
      dbSession,
    );
    const currentAttempt = await paymentRepository.findPaymentAttemptById(
      attempt._id,
      dbSession,
    );

    if (!currentAppointment || !currentAttempt) {
      throw new AppError(404, "NOT_FOUND", "This payment record was not found.");
    }

    if (
      currentAppointment.reservationId !== currentAttempt.reservationId ||
      !currentAppointment.slotId.equals(currentAttempt.slotId)
    ) {
      throw new AppError(
        409,
        "PAYMENT_VERIFICATION_FAILED",
        "The payment record no longer matches this appointment.",
      );
    }

    // Never confirm a cancelled appointment from a delayed/duplicate event.
    if (currentAppointment.status === "Cancelled") {
      return paymentRepository.updatePaymentAttemptById(
        currentAttempt._id,
        {
          status: "failed",
          reconciliationState: "verified",
          stripePaymentStatus: session.payment_status,
          stripeSessionStatus: session.status,
          stripePaymentIntentId: paymentIntentId,
          lastStripeEventId: source.eventId ?? currentAttempt.lastStripeEventId,
          lastStripeEventType:
            source.eventType ?? currentAttempt.lastStripeEventType,
          lastReconciledAt: now,
          failureReason:
            "Stripe payment was verified after the appointment was cancelled. Manual review is required.",
          manualReviewReason:
            "Payment verified after cancellation; do not auto-confirm.",
          updatedAt: now,
        },
        dbSession,
      );
    }

    const appointmentUpdate: Partial<AppointmentRecord> = {
      paymentStatus: "Paid",
      updatedAt: now,
    };

    if (currentAppointment.status === "Pending") {
      appointmentUpdate.status = "Confirmed";
      appointmentUpdate.confirmedAt = currentAppointment.confirmedAt ?? now;
    }

    await appointmentRepository.updateAppointmentById(
      currentAppointment._id,
      appointmentUpdate,
      dbSession,
    );

    // Mark the slot as booked. This is safe/idempotent for the same reservation.
    const database = await getDatabase();
    await database.collection("slots").updateOne(
      {
        _id: currentAppointment.slotId,
        $or: [
          { reservationId: currentAppointment.reservationId },
          { appointmentId: currentAppointment._id },
        ],
      },
      {
        $set: {
          status: "booked",
          reservationId: currentAppointment.reservationId,
          appointmentId: currentAppointment._id,
          holdExpiresAt: currentAppointment.holdExpiresAt,
          updatedAt: now,
        },
      },
      dbSession ? { session: dbSession } : undefined,
    );

    return paymentRepository.updatePaymentAttemptById(
      currentAttempt._id,
      {
        status: "succeeded",
        reconciliationState: "verified",
        stripePaymentStatus: session.payment_status,
        stripeSessionStatus: session.status,
        stripePaymentIntentId: paymentIntentId,
        lastStripeEventId: source.eventId ?? currentAttempt.lastStripeEventId,
        lastStripeEventType:
          source.eventType ?? currentAttempt.lastStripeEventType,
        lastReconciledAt: now,
        paidAt: currentAttempt.paidAt ?? now,
        failureReason: null,
        manualReviewReason: null,
        updatedAt: now,
      },
      dbSession,
    );
  });
}

async function markAttemptExpiredFromStripe(
  attempt: PaymentAttemptRecord,
  session: Stripe.Checkout.Session,
  source: { eventId?: string; eventType?: string },
): Promise<PaymentAttemptRecord | null> {
  const now = new Date();
  return paymentRepository.updatePaymentAttemptById(attempt._id, {
    status: "expired",
    reconciliationState: "verified",
    stripePaymentStatus: session.payment_status,
    stripeSessionStatus: session.status,
    stripePaymentIntentId: getCheckoutSessionPaymentIntentId(session),
    lastStripeEventId: source.eventId ?? attempt.lastStripeEventId,
    lastStripeEventType: source.eventType ?? attempt.lastStripeEventType,
    lastReconciledAt: now,
    expiredAt: attempt.expiredAt ?? now,
    updatedAt: now,
    failureReason: "The Stripe Checkout Session expired before payment completed.",
    manualReviewReason: null,
  });
}

async function markAttemptFailedFromStripe(
  attempt: PaymentAttemptRecord,
  session: Stripe.Checkout.Session,
  reason: string,
  source: { eventId?: string; eventType?: string },
): Promise<PaymentAttemptRecord | null> {
  const now = new Date();
  return paymentRepository.updatePaymentAttemptById(attempt._id, {
    status: "failed",
    reconciliationState: "verified",
    stripePaymentStatus: session.payment_status,
    stripeSessionStatus: session.status,
    stripePaymentIntentId: getCheckoutSessionPaymentIntentId(session),
    lastStripeEventId: source.eventId ?? attempt.lastStripeEventId,
    lastStripeEventType: source.eventType ?? attempt.lastStripeEventType,
    lastReconciledAt: now,
    updatedAt: now,
    failureReason: reason,
  });
}

export async function reconcilePaymentAttempt(
  attempt: PaymentAttemptRecord,
  source: { eventId?: string; eventType?: string } = {},
): Promise<PaymentAttemptRecord> {
  const now = new Date();

  if (attempt.status === "succeeded") {
    return attempt;
  }

  if (!attempt.stripeSessionId) {
    if (shouldMarkManualReview(attempt, now)) {
      const marked = await markAttemptManualReview(
        attempt._id,
        "Checkout creation started but no Stripe session ID was stored. Manual review is required before releasing this hold.",
      );
      return marked ?? attempt;
    }

    return attempt;
  }

  let session: Stripe.Checkout.Session;
  try {
    session = await retrieveCheckoutSession(attempt.stripeSessionId);
  } catch {
    // Do not release or guess. Leave for later reconciliation/manual review.
    const marked = await paymentRepository.updatePaymentAttemptById(attempt._id, {
      reconciliationState: "manual_review",
      manualReviewReason:
        "Stripe session could not be verified during reconciliation. Manual review is required.",
      updatedAt: now,
    });
    return marked ?? attempt;
  }

  assertStripeSessionMatchesAttempt(session, attempt);

  if (isCheckoutSessionPaid(session)) {
    const updated = await markAppointmentPaidFromAttempt(attempt, session, source);
    return updated ?? attempt;
  }

  if (isCheckoutSessionExpired(session)) {
    const updated = await markAttemptExpiredFromStripe(attempt, session, source);
    return updated ?? attempt;
  }

  if (isCheckoutSessionOpen(session)) {
    const updated = await paymentRepository.updatePaymentAttemptById(attempt._id, {
      status: "checkout_session_created",
      reconciliationState: "verified",
      stripePaymentStatus: session.payment_status,
      stripeSessionStatus: session.status,
      stripePaymentIntentId: getCheckoutSessionPaymentIntentId(session),
      stripeExpiresAt: session.expires_at
        ? new Date(session.expires_at * 1000)
        : attempt.stripeExpiresAt,
      stripeCheckoutUrl: session.url ?? attempt.stripeCheckoutUrl,
      lastStripeEventId: source.eventId ?? attempt.lastStripeEventId,
      lastStripeEventType: source.eventType ?? attempt.lastStripeEventType,
      lastReconciledAt: now,
      updatedAt: now,
    });
    return updated ?? attempt;
  }

  const updated = await markAttemptFailedFromStripe(
    attempt,
    session,
    "Stripe reported the checkout session as unpaid and not open.",
    source,
  );
  return updated ?? attempt;
}

export async function reconcilePaymentAttemptById(
  attemptId: ObjectId,
): Promise<PaymentAttemptRecord | null> {
  const attempt = await paymentRepository.findPaymentAttemptById(attemptId);
  if (!attempt) {
    return null;
  }
  return reconcilePaymentAttempt(attempt);
}

export async function reconcileAppointmentPayment(
  appointmentId: ObjectId,
): Promise<PaymentAttemptRecord | null> {
  const attempt =
    await paymentRepository.findLatestPaymentAttemptForAppointment(appointmentId);
  if (!attempt) {
    return null;
  }

  return reconcilePaymentAttempt(attempt);
}

async function getOwnedPendingAppointment(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<AppointmentRecord> {
  const appointment = await appointmentRepository.findAppointmentById(appointmentId);
  if (!appointment) {
    throw new AppError(404, "NOT_FOUND", "This appointment does not exist.");
  }

  assertPatientOwner(viewer, appointment);
  return appointment;
}

function assertAppointmentPayable(appointment: AppointmentRecord, now: Date): void {
  if (appointment.status === "Cancelled") {
    throw new AppError(
      409,
      "APPOINTMENT_NOT_PAYABLE",
      "This appointment was cancelled and can no longer be paid.",
    );
  }

  if (appointment.paymentStatus === "Paid" || appointment.status === "Confirmed") {
    throw new AppError(
      409,
      "APPOINTMENT_ALREADY_PAID",
      "This appointment has already been paid.",
    );
  }

  if (appointment.status !== "Pending" || appointment.paymentStatus !== "Unpaid") {
    throw new AppError(
      409,
      "APPOINTMENT_NOT_PAYABLE",
      "This appointment is not available for payment.",
    );
  }

  if (appointment.holdExpiresAt.getTime() <= now.getTime() + MIN_CHECKOUT_WINDOW_MS) {
    throw new AppError(
      409,
      "HOLD_EXPIRED",
      "This reservation hold has expired or is too close to expiring. Please book a new slot.",
    );
  }
}

async function createNewPaymentAttempt(
  appointment: AppointmentRecord,
): Promise<PaymentAttemptRecord> {
  const now = new Date();
  const record: PaymentAttemptRecord = {
    _id: new ObjectId(),
    appointmentId: appointment._id,
    slotId: appointment.slotId,
    reservationId: appointment.reservationId,
    patientId: appointment.patientId,
    doctorId: appointment.doctorId,
    amountMinor: appointment.feeMinor,
    currency: appointment.currency,
    status: "created",
    reconciliationState: "pending",
    sessionCreationStartedAt: now,
    stripeSessionId: null,
    stripePaymentIntentId: null,
    stripeCheckoutUrl: null,
    stripeExpiresAt: appointment.holdExpiresAt,
    holdExpiresAt: appointment.holdExpiresAt,
    stripePaymentStatus: null,
    stripeSessionStatus: null,
    lastStripeEventId: null,
    lastStripeEventType: null,
    lastReconciledAt: null,
    failureReason: null,
    manualReviewReason: null,
    createdAt: now,
    updatedAt: now,
    paidAt: null,
    expiredAt: null,
  };

  await paymentRepository.insertPaymentAttempt(record);
  return record;
}

async function findOrCreateAttemptForCheckout(
  appointment: AppointmentRecord,
): Promise<{ attempt: PaymentAttemptRecord; reused: boolean }> {
  const now = new Date();
  const latest = await paymentRepository.findLatestPaymentAttemptForAppointment(
    appointment._id,
  );

  if (latest && latest.reservationId === appointment.reservationId) {
    if (latest.status === "succeeded") {
      throw new AppError(
        409,
        "APPOINTMENT_ALREADY_PAID",
        "This appointment has already been paid.",
      );
    }

    if (canReuseCheckout(latest, appointment, now)) {
      return { attempt: latest, reused: true };
    }

    if (latest.status === "uncertain" || latest.reconciliationState === "manual_review") {
      throw new AppError(
        409,
        "PAYMENT_REQUIRES_REVIEW",
        "This payment needs manual review before a new checkout can be created.",
      );
    }

    if (
      latest.status === "checkout_session_created" &&
      latest.stripeSessionId &&
      isCheckoutSessionOpenLike(latest, now)
    ) {
      // Existing session may still be open; reconcile before creating another.
      const reconciled = await reconcilePaymentAttempt(latest);
      if (reconciled.status === "succeeded") {
        throw new AppError(
          409,
          "APPOINTMENT_ALREADY_PAID",
          "This appointment has already been paid.",
        );
      }
      if (canReuseCheckout(reconciled, appointment, new Date())) {
        return { attempt: reconciled, reused: true };
      }
      if (reconciled.status === "uncertain" || reconciled.reconciliationState === "manual_review") {
        throw new AppError(
          409,
          "PAYMENT_REQUIRES_REVIEW",
          "This payment needs manual review before a new checkout can be created.",
        );
      }
    }

    if (
      latest.status === "created" &&
      latest.sessionCreationStartedAt &&
      !latest.stripeSessionId
    ) {
      // A previous create attempt never produced a session ID. Do not guess.
      const reconciled = await reconcilePaymentAttempt(latest);
      if (reconciled.status === "uncertain" || reconciled.reconciliationState === "manual_review") {
        throw new AppError(
          409,
          "PAYMENT_REQUIRES_REVIEW",
          "The previous payment attempt could not be confirmed. Manual review is required.",
        );
      }
      // If it was marked expired/failed safely without a Stripe session, allow a new attempt.
    }
  }

  return { attempt: await createNewPaymentAttempt(appointment), reused: false };
}

function isCheckoutSessionOpenLike(
  attempt: PaymentAttemptRecord,
  now: Date,
): boolean {
  return (
    attempt.stripeSessionStatus === "open" &&
    (attempt.stripeExpiresAt?.getTime() ?? 0) > now.getTime()
  );
}

export async function startCheckoutForAppointment(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<CheckoutStartResult> {
  await releaseExpiredHolds();
  const appointment = await getOwnedPendingAppointment(viewer, appointmentId);
  const now = new Date();
  assertAppointmentPayable(appointment, now);

  const doctor = await findUserById(appointment.doctorId);
  if (!doctor) {
    throw new AppError(409, "APPOINTMENT_NOT_PAYABLE", "This appointment is not available for payment.");
  }

  const { attempt, reused } = await findOrCreateAttemptForCheckout(appointment);

  if (reused && attempt.stripeCheckoutUrl && attempt.stripeExpiresAt) {
    return {
      appointmentId: appointment._id.toHexString(),
      paymentAttemptId: attempt._id.toHexString(),
      checkoutUrl: attempt.stripeCheckoutUrl,
      reusedExistingSession: true,
      expiresAt: attempt.stripeExpiresAt.toISOString(),
    };
  }

  const freshAppointment = await appointmentRepository.findAppointmentById(appointmentId);
  if (!freshAppointment) {
    throw new AppError(404, "NOT_FOUND", "This appointment does not exist.");
  }
  assertPatientOwner(viewer, freshAppointment);
  assertAppointmentPayable(freshAppointment, new Date());

  // Persist creation start before calling Stripe.
  const startedAt = new Date();
  await paymentRepository.updatePaymentAttemptById(attempt._id, {
    sessionCreationStartedAt: attempt.sessionCreationStartedAt ?? startedAt,
    status: "created",
    reconciliationState: "pending",
    updatedAt: startedAt,
    failureReason: null,
  });

  const urls = buildCheckoutUrls(freshAppointment._id.toHexString());
  const expiresAtUnixSeconds = Math.floor(
    freshAppointment.holdExpiresAt.getTime() / 1000,
  );

  const params = {
    appointmentId: freshAppointment._id.toHexString(),
    slotId: freshAppointment.slotId.toHexString(),
    reservationId: freshAppointment.reservationId,
    patientId: freshAppointment.patientId.toHexString(),
    doctorId: freshAppointment.doctorId.toHexString(),
    doctorName: freshAppointment.doctorProfessionalName,
    amountMinor: freshAppointment.feeMinor,
    currency: "bdt" as const,
    expiresAtUnixSeconds,
    successUrl: urls.successUrl,
    cancelUrl: urls.cancelUrl,
    idempotencyKey: makeIdempotencyKey(attempt),
  };

  // Store the intended identical params snapshot before the external call.
  await paymentRepository.updatePaymentAttemptById(attempt._id, {
    amountMinor: freshAppointment.feeMinor,
    currency: freshAppointment.currency,
    holdExpiresAt: freshAppointment.holdExpiresAt,
    stripeExpiresAt: freshAppointment.holdExpiresAt,
    updatedAt: new Date(),
  });

  let session;
  try {
    session = await createCheckoutSession(params);
  } catch (error) {
    // If Stripe call failed, we do not know if a session was created. Mark uncertain.
    await paymentRepository.updatePaymentAttemptById(attempt._id, {
      status: "uncertain",
      reconciliationState: "manual_review",
      manualReviewReason:
        "Stripe Checkout Session creation failed before a session ID could be confirmed. Manual review is required.",
      failureReason:
        error instanceof Error ? error.message.slice(0, 300) : "Stripe session creation failed.",
      updatedAt: new Date(),
    });
    throw new AppError(
      502,
      "CHECKOUT_CREATION_FAILED",
      "We couldn't start Stripe checkout safely. The reservation hold was not released because the payment outcome is uncertain.",
    );
  }

  const stripeSessionId = session.id;
  const checkoutUrl = session.url;
  const sessionExpiresAt = session.expires_at
    ? new Date(session.expires_at * 1000)
    : freshAppointment.holdExpiresAt;

  if (!stripeSessionId || !checkoutUrl) {
    await paymentRepository.updatePaymentAttemptById(attempt._id, {
      stripeSessionId: stripeSessionId ?? null,
      status: "uncertain",
      reconciliationState: "manual_review",
      manualReviewReason:
        "Stripe returned an incomplete checkout session response. Manual review is required.",
      updatedAt: new Date(),
    });
    throw new AppError(
      502,
      "CHECKOUT_CREATION_FAILED",
      "Stripe checkout could not be started safely. Please contact support.",
    );
  }

  // Verify amount/currency from Stripe response before persisting as usable.
  if (
    session.currency?.toLowerCase() !== "bdt" ||
    (session.amount_total ?? freshAppointment.feeMinor) !== freshAppointment.feeMinor
  ) {
    await paymentRepository.updatePaymentAttemptById(attempt._id, {
      stripeSessionId,
      stripeCheckoutUrl: checkoutUrl,
      stripeExpiresAt: sessionExpiresAt,
      status: "uncertain",
      reconciliationState: "manual_review",
      manualReviewReason:
        "Stripe session amount/currency did not match the trusted booking amount.",
      updatedAt: new Date(),
    });
    throw new AppError(
      502,
      "CHECKOUT_CREATION_FAILED",
      "Stripe checkout could not be verified against the booking amount.",
    );
  }

  await paymentRepository.updatePaymentAttemptById(attempt._id, {
    stripeSessionId,
    stripeCheckoutUrl: checkoutUrl,
    stripeExpiresAt: sessionExpiresAt,
    stripePaymentStatus: session.payment_status ?? null,
    stripeSessionStatus: session.status ?? null,
    status: "checkout_session_created",
    reconciliationState: "pending",
    updatedAt: new Date(),
  });

  return {
    appointmentId: freshAppointment._id.toHexString(),
    paymentAttemptId: attempt._id.toHexString(),
    checkoutUrl,
    reusedExistingSession: false,
    expiresAt: sessionExpiresAt.toISOString(),
  };
}

export async function getPaymentStatusForViewer(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
  sessionIdFromQuery: string | null,
): Promise<PaymentStatusView> {
  await releaseExpiredHolds();
  const appointment = await getOwnedPendingAppointment(viewer, appointmentId);

  let attempt = await paymentRepository.findLatestPaymentAttemptForAppointment(
    appointmentId,
  );

  if (sessionIdFromQuery && attempt?.stripeSessionId && sessionIdFromQuery !== attempt.stripeSessionId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "This payment session does not match the appointment.",
    );
  }

  if (sessionIdFromQuery && !attempt) {
    throw new AppError(404, "NOT_FOUND", "No payment attempt was found for this appointment.");
  }

  if (attempt) {
    attempt = await reconcilePaymentAttempt(attempt);
  }

  const freshAppointment =
    (await appointmentRepository.findAppointmentById(appointmentId)) ?? appointment;
  assertPatientOwner(viewer, freshAppointment);

  const message = buildPaymentMessage(freshAppointment, attempt);

  return {
    appointment: {
      id: freshAppointment._id.toHexString(),
      status: freshAppointment.status,
      paymentStatus: freshAppointment.paymentStatus,
      holdExpiresAt: freshAppointment.holdExpiresAt.toISOString(),
      doctorName: freshAppointment.doctorName,
      doctorProfessionalName: freshAppointment.doctorProfessionalName,
      date: freshAppointment.date,
      startTime: freshAppointment.startTime,
      endTime: freshAppointment.endTime,
      feeMinor: freshAppointment.feeMinor,
      currency: freshAppointment.currency,
    },
    payment: attempt ? toPaymentAttemptView(attempt) : null,
    message,
  };
}

function buildPaymentMessage(
  appointment: AppointmentRecord,
  attempt: PaymentAttemptRecord | null,
): string {
  if (appointment.paymentStatus === "Paid") {
    return "Payment verified. Your appointment is confirmed.";
  }

  if (attempt?.status === "uncertain" || attempt?.reconciliationState === "manual_review") {
    return "Payment status is uncertain and needs manual review. The reservation hold will not be released automatically.";
  }

  if (appointment.status === "Cancelled") {
    return "This appointment is cancelled and unpaid. If payment was attempted, it will be reconciled before any slot release.";
  }

  if (attempt?.status === "expired") {
    return "The Stripe checkout session expired before payment was completed.";
  }

  if (attempt?.status === "failed") {
    return "The payment was not completed.";
  }

  return "Payment has not been verified yet.";
}

export async function handleStripeWebhook(
  payload: Buffer,
  signature: string | undefined,
): Promise<{ received: true; ignored?: boolean }> {
  if (!signature) {
    throw new AppError(400, "INVALID_WEBHOOK_SIGNATURE", "Missing Stripe signature.");
  }

  let event: Stripe.Event;
  try {
    event = constructStripeWebhookEvent(payload, signature);
  } catch {
    throw new AppError(400, "INVALID_WEBHOOK_SIGNATURE", "Invalid Stripe signature.");
  }

  if (
    event.type !== "checkout.session.completed" &&
    event.type !== "checkout.session.expired" &&
    event.type !== "checkout.session.async_payment_failed" &&
    event.type !== "checkout.session.async_payment_succeeded"
  ) {
    return { received: true, ignored: true };
  }

  const session = event.data.object as Stripe.Checkout.Session;
  const stripeSessionId = session.id;
  if (!stripeSessionId) {
    return { received: true, ignored: true };
  }

  let attempt = await paymentRepository.findPaymentAttemptByStripeSessionId(stripeSessionId);

  if (!attempt) {
    const appointmentIdRaw = session.metadata?.appointmentId;
    if (appointmentIdRaw && ObjectId.isValid(appointmentIdRaw)) {
      attempt = await paymentRepository.findLatestPaymentAttemptForAppointment(
        new ObjectId(appointmentIdRaw),
      );
    }
  }

  if (!attempt) {
    // Unknown session; acknowledge to avoid retries but do not mutate bookings.
    return { received: true, ignored: true };
  }

  // Idempotency: if this exact event was already applied, return ok.
  if (attempt.lastStripeEventId === event.id && attempt.reconciliationState === "verified") {
    return { received: true };
  }

  // Re-fetch session from Stripe as trusted source.
  const trustedSession = await retrieveCheckoutSession(stripeSessionId);
  assertStripeSessionMatchesAttempt(trustedSession, attempt);
  await reconcilePaymentAttempt(
    { ...attempt, stripeSessionId },
    { eventId: event.id, eventType: event.type },
  );

  return { received: true };
}

export async function expireStaleCheckoutAttempt(
  attempt: PaymentAttemptRecord,
): Promise<PaymentAttemptRecord | null> {
  if (!attempt.stripeSessionId) {
    return reconcilePaymentAttempt(attempt);
  }

  try {
    const session = await retrieveCheckoutSession(attempt.stripeSessionId);
    assertStripeSessionMatchesAttempt(session, attempt);
    if (isCheckoutSessionOpen(session) && (attempt.stripeExpiresAt?.getTime() ?? 0) <= Date.now()) {
      await expireCheckoutSession(attempt.stripeSessionId);
      await retrieveCheckoutSession(attempt.stripeSessionId);
      return reconcilePaymentAttempt(
        { ...attempt, stripeSessionId: attempt.stripeSessionId },
        {},
      );
    }
    return reconcilePaymentAttempt(attempt);
  } catch {
    return markAttemptManualReview(
      attempt._id,
      "Could not safely confirm Stripe expiration state. Manual review is required.",
    );
  }
}


export async function listMyPaymentHistory(
  viewer: AuthenticatedUser,
): Promise<PaymentHistoryItem[]> {
  if (viewer.role !== "PATIENT") {
    throw new AppError(403, "FORBIDDEN", "Only patient accounts can view payment history.");
  }

  await releaseExpiredHolds();
  const attempts = await paymentRepository.findPaymentAttemptsByPatientId(viewer.id);
  const appointmentIds = [...new Set(attempts.map((a) => a.appointmentId.toHexString()))]
    .map((id) => new ObjectId(id));

  const appointments = await Promise.all(
    appointmentIds.map((id) => appointmentRepository.findAppointmentById(id)),
  );
  const appointmentMap = new Map(
    appointments.filter((a): a is AppointmentRecord => a !== null).map((a) => [a._id.toHexString(), a]),
  );

  return attempts.map((attempt) => {
    const appointment = appointmentMap.get(attempt.appointmentId.toHexString()) ?? null;
    return {
      payment: toPaymentAttemptView(attempt),
      appointment: appointment
        ? {
            id: appointment._id.toHexString(),
            status: appointment.status,
            paymentStatus: appointment.paymentStatus,
            doctorProfessionalName: appointment.doctorProfessionalName,
            specialtyOrDepartment: appointment.doctorSpecialtyOrDepartment,
            date: appointment.date,
            startTime: appointment.startTime,
            endTime: appointment.endTime,
            mode: appointment.mode,
            feeMinor: appointment.feeMinor,
            currency: appointment.currency,
          }
        : null,
    };
  });
}

function formatMoney(minor: number, currency: string): string {
  return `${currency} ${(minor / 100).toFixed(2)}`;
}

export async function getPaymentReceiptPdf(
  viewer: AuthenticatedUser,
  paymentAttemptId: ObjectId,
): Promise<{ filename: string; bytes: Uint8Array }> {
  if (viewer.role !== "PATIENT") {
    throw new AppError(403, "FORBIDDEN", "Only patient accounts can download payment receipts.");
  }

  const attempt = await paymentRepository.findPaymentAttemptById(paymentAttemptId);
  if (!attempt) {
    throw new AppError(404, "NOT_FOUND", "This payment record was not found.");
  }

  if (!attempt.patientId.equals(viewer.id)) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to access this receipt.");
  }

  const appointment = await appointmentRepository.findAppointmentById(attempt.appointmentId);
  if (!appointment || !appointment.patientId.equals(viewer.id)) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to access this receipt.");
  }

  // Reconcile before issuing receipt when possible.
  const reconciled = await reconcilePaymentAttempt(attempt);
  const freshAppointment =
    (await appointmentRepository.findAppointmentById(attempt.appointmentId)) ?? appointment;

  if (freshAppointment.paymentStatus !== "Paid" || reconciled.status !== "succeeded") {
    throw new AppError(
      409,
      "RECEIPT_NOT_AVAILABLE",
      "A receipt is available only after payment has been verified as paid.",
    );
  }

  const doctor = await findUserById(freshAppointment.doctorId);
  const doctorLicense =
    doctor?.doctorApplication?.status === "Approved"
      ? doctor.doctorApplication.details.medicalLicense?.trim() || null
      : null;
  const paidAt = (
    reconciled.paidAt ??
    freshAppointment.confirmedAt ??
    freshAppointment.updatedAt
  ).toISOString();

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const { height } = page.getSize();

  let y = height - 56;
  const draw = (text: string, opts?: { bold?: boolean; size?: number; color?: ReturnType<typeof rgb> }) => {
    const size = opts?.size ?? 11;
    page.drawText(text, {
      x: 56,
      y,
      size,
      font: opts?.bold ? bold : font,
      color: opts?.color ?? rgb(0.12, 0.16, 0.2),
    });
    y -= size + 8;
  };

  draw("Consultation Invoice", { bold: true, size: 20 });
  y -= 6;
  draw("This invoice confirms a backend-verified Stripe payment for a CareSync appointment.", { size: 10, color: rgb(0.35, 0.4, 0.45) });
  y -= 8;

  const line = () => {
    page.drawLine({ start: { x: 56, y: y + 4 }, end: { x: 539, y: y + 4 }, thickness: 1, color: rgb(0.86, 0.89, 0.91) });
    y -= 12;
  };

  line();
  draw("Invoice details", { bold: true, size: 13 });
  draw(`Invoice ID: ${reconciled._id.toHexString()}`);
  draw(`Appointment status: ${freshAppointment.status}`);
  y -= 4;
  line();
  draw("Patient", { bold: true, size: 13 });
  draw(`Name: ${freshAppointment.patientName}`);
  draw(`Appointment ID: ${freshAppointment._id.toHexString()}`);
  y -= 4;
  line();
  draw("Doctor / consultation", { bold: true, size: 13 });
  draw(`Doctor: ${freshAppointment.doctorProfessionalName}`);
  draw(`Specialty: ${freshAppointment.doctorSpecialtyOrDepartment}`);
  draw(`Registration / license number: ${doctorLicense ?? "Not available"}`);
  draw(`Date: ${freshAppointment.date}`);
  draw(`Time: ${freshAppointment.startTime} - ${freshAppointment.endTime} (Asia/Dhaka)`);
  draw(`Mode: ${freshAppointment.mode}`);
  draw(`Clinic: ${freshAppointment.clinicAffiliation ?? "Not listed"}`);
  y -= 4;
  line();
  draw("Fee breakdown", { bold: true, size: 13 });
  draw(`Consultation fee: ${formatMoney(freshAppointment.feeMinor, freshAppointment.currency)}`);
  draw(`Other charges: ${formatMoney(0, freshAppointment.currency)}`);
  draw(`Total paid: ${formatMoney(reconciled.amountMinor, reconciled.currency)}`);
  draw(`Currency: ${freshAppointment.currency}`);
  y -= 4;
  line();
  draw("Payment confirmation", { bold: true, size: 13 });
  draw(`Status: ${freshAppointment.paymentStatus}`);
  draw(`Paid date: ${paidAt}`);
  draw(`Stripe session: ${reconciled.stripeSessionId ?? "N/A"}`);
  draw(`Payment reference: ${reconciled.stripePaymentIntentId ?? "N/A"}`);
  y -= 8;
  draw("CareSync records this payment as verified only after trusted Stripe reconciliation.", { size: 9, color: rgb(0.35, 0.4, 0.45) });

  const bytes = await pdf.save();
  return {
    filename: `caresync-receipt-${reconciled._id.toHexString()}.pdf`,
    bytes,
  };
}

