import { randomUUID } from "node:crypto";

import { ObjectId } from "mongodb";

import {
  isDuplicateKeyError,
  runInTransaction,
} from "../../db/transactions.js";
import { AppError } from "../../lib/http-error.js";
import type { UserDocument } from "../users/user.types.js";
import type { AuthenticatedUser } from "../users/user.types.js";
import { findUserById } from "../users/users.repository.js";
import * as slotRepository from "../slots/slot.repository.js";
import type { SlotRecord } from "../slots/slot.types.js";
import * as appointmentRepository from "./appointment.repository.js";
import { releaseExpiredHolds } from "./appointment.cleanup.js";
import * as paymentRepository from "../payments/payment.repository.js";
import {
  expireCheckoutSession,
  isCheckoutSessionExpired,
  isCheckoutSessionOpen,
  isCheckoutSessionPaid,
  retrieveCheckoutSession,
} from "../payments/stripe.js";
import { isStripeConfigured } from "../../config/env.js";
import type {
  AppointmentRecord,
  AppointmentView,
} from "./appointment.types.js";
import type { AppointmentCreateInput } from "./appointment.validation.js";

export const HOLD_DURATION_MS = 31 * 60 * 1000;

function assertEligiblePatient(user: UserDocument | null): UserDocument {
  if (!user) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  if (user.role !== "PATIENT") {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only patient accounts can book appointments.",
    );
  }

  if (user.accountStatus !== "Active") {
    throw new AppError(
      403,
      "ACCOUNT_SUSPENDED",
      "This account is not active.",
    );
  }

  return user;
}

function assertSlotBookable(slot: SlotRecord, now: Date): void {
  if (slot.startAt.getTime() <= now.getTime()) {
    throw new AppError(
      409,
      "SLOT_UNAVAILABLE",
      "This slot has already started. Refresh availability and choose another time.",
    );
  }

  if (
    slot.status !== "available" ||
    slot.reservationId !== null ||
    slot.appointmentId !== null ||
    slot.holdExpiresAt !== null
  ) {
    throw new AppError(
      409,
      "SLOT_UNAVAILABLE",
      "This slot is no longer available. Refresh availability and choose another time.",
    );
  }
}

function assertBookableDoctor(
  user: UserDocument | null,
  slot: SlotRecord,
): UserDocument {
  if (
    !user ||
    user.role !== "DOCTOR" ||
    user.accountStatus !== "Active" ||
    !user.doctorApplication ||
    user.doctorApplication.status !== "Approved"
  ) {
    throw new AppError(
      409,
      "SLOT_UNAVAILABLE",
      "This doctor is not currently available for booking. Refresh availability and choose another doctor.",
    );
  }

  const details = user.doctorApplication.details;
  if (
    !details.modes.includes(slot.mode) ||
    (slot.mode === "In-Person" && !details.clinicAffiliation)
  ) {
    throw new AppError(
      409,
      "SLOT_UNAVAILABLE",
      "This consultation option is no longer available. Refresh availability and choose another slot.",
    );
  }

  return user;
}

function toAppointmentView(record: AppointmentRecord): AppointmentView {
  return {
    id: record._id.toHexString(),
    patientId: record.patientId.toHexString(),
    doctorId: record.doctorId.toHexString(),
    slotId: record.slotId.toHexString(),
    reservationId: record.reservationId,
    patientName: record.patientName,
    doctor: {
      id: record.doctorId.toHexString(),
      name: record.doctorName,
      professionalName: record.doctorProfessionalName,
      specialtyOrDepartment: record.doctorSpecialtyOrDepartment,
      clinicAffiliation: record.clinicAffiliation,
      city: record.doctorCity,
    },
    date: record.date,
    startTime: record.startTime,
    endTime: record.endTime,
    startAt: record.startAt.toISOString(),
    endAt: record.endAt.toISOString(),
    mode: record.mode,
    clinicAffiliation: record.clinicAffiliation,
    feeMinor: record.feeMinor,
    currency: record.currency,
    symptomNote: record.symptomNote,
    status: record.status,
    paymentStatus: record.paymentStatus,
    holdExpiresAt: record.holdExpiresAt.toISOString(),
    attendance: record.attendance,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    confirmedAt: record.confirmedAt ? record.confirmedAt.toISOString() : null,
    startedAt: record.startedAt ? record.startedAt.toISOString() : null,
    completedAt: record.completedAt ? record.completedAt.toISOString() : null,
    cancelledAt: record.cancelledAt ? record.cancelledAt.toISOString() : null,
    cancellationReason: record.cancellationReason,
  };
}

export async function createAppointment(
  patientId: ObjectId,
  input: AppointmentCreateInput,
): Promise<AppointmentView> {
  // Release any expired unpaid holds before the booking attempt. This is
  // bounded and idempotent; the atomic claim below remains the final authority.
  await releaseExpiredHolds();

  try {
    const record = await runInTransaction(async (session) => {
      const patient = assertEligiblePatient(
        await findUserById(patientId, session),
      );

      const slot = await slotRepository.findSlotById(input.slotId, session);
      if (!slot) {
        throw new AppError(
          404,
          "NOT_FOUND",
          "This appointment slot does not exist.",
        );
      }

      const now = new Date();
      assertSlotBookable(slot, now);

      const doctor = assertBookableDoctor(
        await findUserById(slot.doctorId, session),
        slot,
      );
      const details = doctor.doctorApplication?.details;
      if (!details) {
        throw new AppError(
          409,
          "SLOT_UNAVAILABLE",
          "This doctor is not currently available for booking. Refresh availability and choose another doctor.",
        );
      }

      // Explicit conflict check (brief requires Confirmed-status verification before save).
      // The atomic slot claim + unique active-slot index remain the final protection.
      const conflictingAppointment =
        await appointmentRepository.findConflictingDoctorAppointment(
          {
            doctorId: doctor._id,
            startAt: slot.startAt,
            endAt: slot.endAt,
          },
          session,
        );
      if (conflictingAppointment) {
        throw new AppError(
          409,
          "SLOT_UNAVAILABLE",
          "This doctor already has a confirmed appointment for this time. Refresh availability and choose another slot.",
        );
      }

      const appointmentId = new ObjectId();
      const reservationId = randomUUID();
      const holdExpiresAt = new Date(now.getTime() + HOLD_DURATION_MS);

      const claimed = await slotRepository.claimAvailableSlot(
        {
          slotId: slot._id,
          doctorId: slot.doctorId,
          now,
          reservationId,
          appointmentId,
          holdExpiresAt,
        },
        session,
      );

      if (!claimed) {
        throw new AppError(
          409,
          "SLOT_UNAVAILABLE",
          "This slot was just reserved by another patient. Refresh availability and choose another time.",
        );
      }

      const appointment: AppointmentRecord = {
        _id: appointmentId,
        patientId: patient._id,
        doctorId: doctor._id,
        slotId: slot._id,
        activeSlotId: slot._id,
        reservationId,
        patientName: patient.name,
        doctorName: doctor.name,
        doctorProfessionalName: details.professionalName,
        doctorSpecialtyOrDepartment: details.specialtyOrDepartment,
        doctorCity: details.city,
        date: slot.date,
        startTime: slot.startTime,
        endTime: slot.endTime,
        startAt: slot.startAt,
        endAt: slot.endAt,
        mode: slot.mode,
        clinicAffiliation: details.clinicAffiliation,
        feeMinor: slot.feeMinor,
        currency: slot.currency,
        symptomNote: input.symptomNote,
        status: "Pending",
        paymentStatus: "Unpaid",
        holdExpiresAt,
        attendance: "Pending",
        createdAt: now,
        updatedAt: now,
        confirmedAt: null,
        startedAt: null,
        completedAt: null,
        cancelledAt: null,
        cancellationReason: null,
      };

      await appointmentRepository.insertAppointment(appointment, session);

      return appointment;
    });

    return toAppointmentView(record);
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        409,
        "SLOT_UNAVAILABLE",
        "This slot was just reserved by another patient. Refresh availability and choose another time.",
      );
    }

    if (
      error instanceof AppError &&
      error.statusCode === 409 &&
      error.code === "CONFLICT"
    ) {
      throw new AppError(
        409,
        "SLOT_UNAVAILABLE",
        "This slot changed while you were booking. Refresh availability and choose another time.",
      );
    }

    throw error;
  }
}

export async function getAppointmentForViewer(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<AppointmentView> {
  await releaseExpiredHolds();

  const record = await appointmentRepository.findAppointmentById(appointmentId);
  if (!record) {
    throw new AppError(
      404,
      "NOT_FOUND",
      "This appointment does not exist.",
    );
  }

  const isOwningPatient =
    viewer.role === "PATIENT" && record.patientId.equals(viewer.id);
  const isAssignedDoctor =
    viewer.role === "DOCTOR" && record.doctorId.equals(viewer.id);

  if (!isOwningPatient && !isAssignedDoctor) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not have permission to view this appointment.",
    );
  }

  return toAppointmentView(record);
}

export async function listMyAppointments(
  viewer: AuthenticatedUser,
): Promise<AppointmentView[]> {
  if (viewer.role !== "PATIENT") {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only patient accounts can view this appointment list.",
    );
  }

  await releaseExpiredHolds();
  const records = await appointmentRepository.findAppointmentsByPatientId(
    viewer.id,
  );
  return records.map(toAppointmentView);
}

function canCancelWithoutStripeSession(
  attempt: {
    status: string;
    reconciliationState: string;
    sessionCreationStartedAt: Date | null;
    stripeSessionId: string | null;
  } | null,
): boolean {
  if (!attempt) {
    return true;
  }

  if (attempt.stripeSessionId) {
    return false;
  }

  // No Stripe session ID. If creation never started, no payment outcome exists.
  if (!attempt.sessionCreationStartedAt) {
    return true;
  }

  // Creation started but no session ID persisted: outcome is uncertain.
  return false;
}

export async function cancelMyPendingAppointment(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<AppointmentView> {
  if (viewer.role !== "PATIENT") {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only patient accounts can cancel appointments.",
    );
  }

  await releaseExpiredHolds();

  const appointment = await appointmentRepository.findAppointmentById(appointmentId);
  if (!appointment) {
    throw new AppError(404, "NOT_FOUND", "This appointment does not exist.");
  }

  if (!appointment.patientId.equals(viewer.id)) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not have permission to cancel this appointment.",
    );
  }

  if (appointment.status !== "Pending") {
    throw new AppError(
      409,
      "APPOINTMENT_NOT_CANCELLABLE",
      "Only pending appointments can be cancelled.",
    );
  }

  if (appointment.paymentStatus === "Paid") {
    throw new AppError(
      409,
      "APPOINTMENT_NOT_CANCELLABLE",
      "Paid appointments cannot be cancelled through this action.",
    );
  }

  const latestAttempt =
    await paymentRepository.findLatestPaymentAttemptForAppointment(appointmentId);

  if (latestAttempt && latestAttempt.reservationId !== appointment.reservationId) {
    // Stale attempt record does not belong to this reservation.
    // Fall through only if it does not indicate a Stripe session; otherwise block.
    if (latestAttempt.stripeSessionId) {
      throw new AppError(
        409,
        "PAYMENT_REQUIRES_REVIEW",
        "This appointment has a payment record that does not match the reservation. Manual review is required.",
      );
    }
  }

  const attempt =
    latestAttempt && latestAttempt.reservationId === appointment.reservationId
      ? latestAttempt
      : null;

  if (attempt?.status === "succeeded") {
    throw new AppError(
      409,
      "APPOINTMENT_NOT_CANCELLABLE",
      "This appointment has a successful payment and cannot be cancelled.",
    );
  }

  if (attempt?.status === "uncertain" || attempt?.reconciliationState === "manual_review") {
    throw new AppError(
      409,
      "PAYMENT_REQUIRES_REVIEW",
      "This payment needs manual review before the appointment can be cancelled.",
    );
  }

  if (attempt?.stripeSessionId) {
    if (!isStripeConfigured()) {
      throw new AppError(
        503,
        "STRIPE_NOT_CONFIGURED",
        "Stripe is not configured, so the payment outcome cannot be verified safely.",
      );
    }

    let stripeSession = await retrieveCheckoutSession(attempt.stripeSessionId);

    if (isCheckoutSessionPaid(stripeSession)) {
      await paymentRepository.updatePaymentAttemptById(attempt._id, {
        status: "succeeded",
        reconciliationState: "manual_review",
        stripePaymentStatus: stripeSession.payment_status,
        stripeSessionStatus: stripeSession.status,
        manualReviewReason:
          "Stripe reports payment as paid during cancellation. Manual review is required.",
        updatedAt: new Date(),
      });
      throw new AppError(
        409,
        "APPOINTMENT_NOT_CANCELLABLE",
        "Stripe reports this appointment as paid. It cannot be cancelled.",
      );
    }

    if (isCheckoutSessionOpen(stripeSession)) {
      try {
        await expireCheckoutSession(attempt.stripeSessionId);
        stripeSession = await retrieveCheckoutSession(attempt.stripeSessionId);
      } catch {
        await paymentRepository.updatePaymentAttemptById(attempt._id, {
          status: "uncertain",
          reconciliationState: "manual_review",
          manualReviewReason:
            "Could not verify Stripe Checkout Session expiration during cancellation. Manual review is required.",
          updatedAt: new Date(),
        });
        throw new AppError(
          409,
          "PAYMENT_REQUIRES_REVIEW",
          "The payment outcome could not be verified safely. The appointment was not cancelled.",
        );
      }
    }

    if (isCheckoutSessionPaid(stripeSession)) {
      throw new AppError(
        409,
        "APPOINTMENT_NOT_CANCELLABLE",
        "Stripe reports this appointment as paid. It cannot be cancelled.",
      );
    }

    if (!isCheckoutSessionExpired(stripeSession)) {
      await paymentRepository.updatePaymentAttemptById(attempt._id, {
        status: "uncertain",
        reconciliationState: "manual_review",
        manualReviewReason:
          "Stripe session is not safely expired/unpaid. Manual review is required before cancellation.",
        stripePaymentStatus: stripeSession.payment_status,
        stripeSessionStatus: stripeSession.status ?? null,
        updatedAt: new Date(),
      });
      throw new AppError(
        409,
        "PAYMENT_REQUIRES_REVIEW",
        "The payment outcome could not be verified as unpaid. The appointment was not cancelled.",
      );
    }

    // Expired and unpaid according to Stripe.
    await paymentRepository.updatePaymentAttemptById(attempt._id, {
      status: "expired",
      reconciliationState: "verified",
      stripePaymentStatus: stripeSession.payment_status,
      stripeSessionStatus: stripeSession.status,
      expiredAt: attempt.expiredAt ?? new Date(),
      lastReconciledAt: new Date(),
      updatedAt: new Date(),
      failureReason: "Stripe Checkout Session expired before payment completed.",
      manualReviewReason: null,
    });
  } else if (!canCancelWithoutStripeSession(attempt)) {
    await paymentRepository.updatePaymentAttemptById(attempt!._id, {
      status: "uncertain",
      reconciliationState: "manual_review",
      manualReviewReason:
        "Checkout creation started but no Stripe session ID was stored. Manual review is required before cancellation.",
      updatedAt: new Date(),
    });
    throw new AppError(
      409,
      "PAYMENT_REQUIRES_REVIEW",
      "The payment outcome is uncertain. The appointment was not cancelled.",
    );
  }

  // Re-load and cancel conditionally (ownership + Pending + Unpaid).
  const fresh = await appointmentRepository.findAppointmentById(appointmentId);
  if (!fresh) {
    throw new AppError(404, "NOT_FOUND", "This appointment does not exist.");
  }
  if (!fresh.patientId.equals(viewer.id)) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to cancel this appointment.");
  }
  if (fresh.status !== "Pending" || fresh.paymentStatus !== "Unpaid") {
    throw new AppError(
      409,
      "APPOINTMENT_NOT_CANCELLABLE",
      "Only pending unpaid appointments can be cancelled.",
    );
  }

  const now = new Date();
  const cancelled = await appointmentRepository.cancelPendingAppointmentByPatient(
    fresh._id,
    viewer.id,
    now,
    "Cancelled by patient before payment.",
  );

  if (!cancelled) {
    throw new AppError(
      409,
      "APPOINTMENT_NOT_CANCELLABLE",
      "This appointment could not be cancelled. Refresh and try again.",
    );
  }

  await slotRepository.releaseHeldSlotByReservation(
    cancelled.slotId,
    cancelled._id,
    cancelled.reservationId,
    now,
  );

  // Return the freshest view (slot release is best-effort after conditional cancel).
  const finalRecord =
    (await appointmentRepository.findAppointmentById(cancelled._id)) ?? cancelled;
  return toAppointmentView(finalRecord);
}


export type DoctorQueueAppointmentView = AppointmentView & {
  visitHistory: Array<{
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    status: AppointmentRecord["status"];
    attendance: AppointmentRecord["attendance"];
    symptomNote: string;
  }>;
};

export type DoctorQueueResponse = {
  appointments: DoctorQueueAppointmentView[];
  totalAppointments: number;
};

function assertEligibleDoctorViewer(viewer: AuthenticatedUser): void {
  if (viewer.role !== "DOCTOR") {
    throw new AppError(403, "FORBIDDEN", "Only doctor accounts can access this resource.");
  }
}

function toVisitHistoryItem(record: AppointmentRecord) {
  return {
    id: record._id.toHexString(),
    date: record.date,
    startTime: record.startTime,
    endTime: record.endTime,
    status: record.status,
    attendance: record.attendance,
    symptomNote: record.symptomNote,
  };
}

export async function getDoctorQueue(
  viewer: AuthenticatedUser,
): Promise<DoctorQueueResponse> {
  assertEligibleDoctorViewer(viewer);
  await releaseExpiredHolds();

  const records = await appointmentRepository.findAppointmentsByDoctorId(viewer.id);
  const queueRecords = records.filter((record) =>
    ["Confirmed", "In-Progress", "Completed"].includes(record.status),
  );

  const byPatient = new Map<string, AppointmentRecord[]>();
  for (const record of records) {
    const key = record.patientId.toHexString();
    const list = byPatient.get(key) ?? [];
    list.push(record);
    byPatient.set(key, list);
  }

  const appointments = queueRecords
    .map((record) => {
      const history = (byPatient.get(record.patientId.toHexString()) ?? [])
        .filter((item) => !item._id.equals(record._id))
        .filter((item) => item.status !== "Pending")
        .sort((a, b) => b.startAt.getTime() - a.startAt.getTime())
        .slice(0, 10)
        .map(toVisitHistoryItem);

      return {
        ...toAppointmentView(record),
        visitHistory: history,
      };
    })
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());

  return {
    appointments,
    totalAppointments: records.length,
  };
}

export async function startMyAppointment(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<AppointmentView> {
  assertEligibleDoctorViewer(viewer);
  await releaseExpiredHolds();

  const existing = await appointmentRepository.findAppointmentById(appointmentId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "This appointment does not exist.");
  }
  if (!existing.doctorId.equals(viewer.id)) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to manage this appointment.");
  }
  if (existing.status !== "Confirmed") {
    throw new AppError(409, "INVALID_APPOINTMENT_TRANSITION", "Only confirmed appointments can be started.");
  }

  const updated = await appointmentRepository.startAppointmentForDoctor(appointmentId, viewer.id, new Date());
  if (!updated) {
    throw new AppError(409, "INVALID_APPOINTMENT_TRANSITION", "This appointment could not be started. Refresh and try again.");
  }
  return toAppointmentView(updated);
}

export async function completeMyAppointment(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<AppointmentView> {
  assertEligibleDoctorViewer(viewer);
  await releaseExpiredHolds();

  const existing = await appointmentRepository.findAppointmentById(appointmentId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "This appointment does not exist.");
  }
  if (!existing.doctorId.equals(viewer.id)) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to manage this appointment.");
  }
  if (existing.status !== "In-Progress") {
    throw new AppError(409, "INVALID_APPOINTMENT_TRANSITION", "Only in-progress appointments can be completed.");
  }

  const updated = await appointmentRepository.completeAppointmentForDoctor(appointmentId, viewer.id, new Date());
  if (!updated) {
    throw new AppError(409, "INVALID_APPOINTMENT_TRANSITION", "This appointment could not be completed. Refresh and try again.");
  }
  return toAppointmentView(updated);
}

export async function markMyAppointmentAttendance(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
  attendance: "Present" | "Absent",
): Promise<AppointmentView> {
  assertEligibleDoctorViewer(viewer);
  await releaseExpiredHolds();

  const existing = await appointmentRepository.findAppointmentById(appointmentId);
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "This appointment does not exist.");
  }
  if (!existing.doctorId.equals(viewer.id)) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to manage this appointment.");
  }
  if (!["Confirmed", "In-Progress", "Completed"].includes(existing.status)) {
    throw new AppError(409, "INVALID_ATTENDANCE_UPDATE", "Attendance can only be marked for confirmed, in-progress, or completed appointments.");
  }

  const updated = await appointmentRepository.updateAttendanceForDoctor(appointmentId, viewer.id, attendance, new Date());
  if (!updated) {
    throw new AppError(409, "INVALID_ATTENDANCE_UPDATE", "Attendance could not be updated. Refresh and try again.");
  }
  return toAppointmentView(updated);
}
