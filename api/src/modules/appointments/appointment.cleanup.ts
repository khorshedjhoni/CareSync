import {
  RetryWholeTransactionError,
  runInTransaction,
} from "../../db/transactions.js";
import * as slotRepository from "../slots/slot.repository.js";
import type { SlotRecord } from "../slots/slot.types.js";
import * as appointmentRepository from "./appointment.repository.js";

/**
 * Cleanup runs opportunistically on slot reads and booking. It is bounded per
 * invocation because the API is serverless: no in-memory timers or background
 * workers are used, and database timestamps remain the source of truth.
 */
const CLEANUP_BATCH_LIMIT = 25;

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

    const paymentStarted = await appointmentRepository.hasPaymentAttemptForHold(
      {
        appointmentId: current.appointmentId,
        slotId: current._id,
        reservationId,
      },
      session,
    );

    // Never release a slot when a payment attempt exists, because its outcome
    // may be successful or still uncertain. The payment phase owns recovery.
    if (paymentStarted) {
      return false;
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
