import {
  RetryWholeTransactionError,
  runInTransaction,
} from "../../db/transactions.js";
import * as slotRepository from "../slots/slot.repository.js";
import type { SlotRecord } from "../slots/slot.types.js";
import { isStripeConfigured } from "../../config/env.js";
import * as appointmentRepository from "./appointment.repository.js";
import * as paymentRepository from "../payments/payment.repository.js";
import {
  expireCheckoutSession,
  isCheckoutSessionExpired,
  isCheckoutSessionOpen,
  isCheckoutSessionPaid,
  retrieveCheckoutSession,
} from "../payments/stripe.js";
import type { PaymentAttemptRecord } from "../payments/payment.types.js";

/**
 * Cleanup runs opportunistically on slot reads and booking. It is bounded per
 * invocation because the API is serverless: no in-memory timers or background
 * workers are used, and database timestamps remain the source of truth.
 */
const CLEANUP_BATCH_LIMIT = 25;

async function markAttemptManualReview(
  attempt: PaymentAttemptRecord,
  reason: string,
  session?: import("mongodb").ClientSession,
): Promise<void> {
  await paymentRepository.updatePaymentAttemptById(
    attempt._id,
    {
      status: "uncertain",
      reconciliationState: "manual_review",
      manualReviewReason: reason,
      updatedAt: new Date(),
    },
    session,
  );
}

async function canSafelyReleaseForPaymentAttempt(
  attempt: PaymentAttemptRecord,
  now: Date,
  dbSession: import("mongodb").ClientSession,
): Promise<boolean> {
  if (attempt.status === "succeeded") {
    return false;
  }

  if (attempt.status === "uncertain" || attempt.reconciliationState === "manual_review") {
    return false;
  }

  if (!attempt.stripeSessionId) {
    // No Stripe session was persisted. If creation was started, outcome is uncertain.
    if (attempt.sessionCreationStartedAt) {
      if (now.getTime() - attempt.sessionCreationStartedAt.getTime() >= 24 * 60 * 60 * 1000) {
        await markAttemptManualReview(
          attempt,
          "Checkout creation started but no Stripe session ID was stored after 24 hours. Manual review is required.",
          dbSession,
        );
      }
      return false;
    }

    // Created record but no creation start/session - safe to ignore.
    return true;
  }

  if (!isStripeConfigured()) {
    // Cannot verify a Stripe session outcome without configuration.
    return false;
  }

  try {
    let stripeSession = await retrieveCheckoutSession(attempt.stripeSessionId);

    if (isCheckoutSessionPaid(stripeSession)) {
      await paymentRepository.updatePaymentAttemptById(
        attempt._id,
        {
          status: "succeeded",
          reconciliationState: "manual_review",
          stripePaymentStatus: stripeSession.payment_status,
          stripeSessionStatus: stripeSession.status,
          manualReviewReason:
            "Stripe reports payment as paid but the local appointment was not confirmed during cleanup. Manual review is required.",
          updatedAt: new Date(),
        },
        dbSession,
      );
      return false;
    }

    if (
      isCheckoutSessionOpen(stripeSession) &&
      (attempt.holdExpiresAt.getTime() <= now.getTime() ||
        (stripeSession.expires_at ?? 0) * 1000 <= now.getTime())
    ) {
      try {
        await expireCheckoutSession(attempt.stripeSessionId);
        stripeSession = await retrieveCheckoutSession(attempt.stripeSessionId);
      } catch {
        await markAttemptManualReview(
          attempt,
          "Could not confirm Stripe session expiration during cleanup. Manual review is required.",
          dbSession,
        );
        return false;
      }
    }

    if (isCheckoutSessionExpired(stripeSession) && !isCheckoutSessionPaid(stripeSession)) {
      await paymentRepository.updatePaymentAttemptById(
        attempt._id,
        {
          status: "expired",
          reconciliationState: "verified",
          stripePaymentStatus: stripeSession.payment_status,
          stripeSessionStatus: stripeSession.status,
          expiredAt: attempt.expiredAt ?? now,
          lastReconciledAt: now,
          updatedAt: now,
          failureReason:
            "Stripe Checkout Session expired before payment completed.",
        },
        dbSession,
      );
      return true;
    }

    if (isCheckoutSessionOpen(stripeSession)) {
      // Still open; do not release.
      return false;
    }

    await markAttemptManualReview(
      attempt,
      "Stripe session is in an unexpected unpaid state. Manual review is required.",
      dbSession,
    );
    return false;
  } catch {
    await markAttemptManualReview(
      attempt,
      "Stripe session could not be verified during cleanup. Manual review is required.",
      dbSession,
    );
    return false;
  }
}

async function releaseOneExpiredHold(
  slot: SlotRecord,
  now: Date,
): Promise<boolean> {
  return runInTransaction(async (session) => {
    const current = await slotRepository.findSlotById(slot._id, session);

    if (
      !current ||
      current.status !== "held" ||
      !current.reservationId ||
      !current.holdExpiresAt ||
      current.holdExpiresAt.getTime() > now.getTime()
    ) {
      return false;
    }

    const reservationId = current.reservationId;
    const latestAttempt =
      current.appointmentId
        ? await paymentRepository.findLatestPaymentAttemptForAppointment(
            current.appointmentId,
            session,
          )
        : null;

    if (latestAttempt) {
      // Only consider attempts for the same reservation.
      if (latestAttempt.reservationId !== reservationId) {
        return false;
      }

      const safeToRelease = await canSafelyReleaseForPaymentAttempt(
        latestAttempt,
        now,
        session,
      );
      if (!safeToRelease) {
        return false;
      }
    } else {
      const paymentStarted = await appointmentRepository.hasPaymentAttemptForHold(
        {
          appointmentId: current.appointmentId,
          slotId: current._id,
          reservationId,
        },
        session,
      );
      if (paymentStarted) {
        return false;
      }
    }

    if (current.appointmentId) {
      const appointment = await appointmentRepository.findAppointmentById(
        current.appointmentId,
        session,
      );

      if (appointment) {
        if (
          !appointment.slotId.equals(current._id) ||
          appointment.reservationId !== reservationId
        ) {
          return false;
        }

        if (appointment.paymentStatus === "Paid" || appointment.status === "Confirmed") {
          return false;
        }

        if (
          appointment.status === "Cancelled" &&
          appointment.paymentStatus === "Unpaid"
        ) {
          await appointmentRepository.clearActiveSlotForCancelledAppointment(
            appointment._id,
            current._id,
            reservationId,
            now,
            session,
          );
        } else if (
          appointment.status === "Pending" &&
          appointment.paymentStatus === "Unpaid"
        ) {
          const cancelled =
            await appointmentRepository.cancelExpiredPendingAppointment(
              appointment._id,
              current._id,
              reservationId,
              now,
              session,
            );

          if (!cancelled) {
            throw new RetryWholeTransactionError(
              "The appointment changed during hold cleanup.",
            );
          }
        } else {
          return false;
        }
      }
    }

    const released = await slotRepository.releaseExpiredHeldSlot(
      current._id,
      reservationId,
      now,
      session,
    );

    if (!released) {
      throw new RetryWholeTransactionError(
        "The slot changed during hold cleanup.",
      );
    }

    return true;
  });
}

export async function releaseExpiredHolds(): Promise<number> {
  const now = new Date();

  let expiredSlots: SlotRecord[];
  try {
    expiredSlots = await slotRepository.findExpiredHeldSlots(
      now,
      CLEANUP_BATCH_LIMIT,
    );
  } catch {
    return 0;
  }

  let released = 0;

  for (const slot of expiredSlots) {
    try {
      if (await releaseOneExpiredHold(slot, now)) {
        released += 1;
      }
    } catch {
      // Cleanup is best effort. A concurrent request may have already changed
      // the same slot; the next read or booking attempt will retry safely.
    }
  }

  return released;
}
