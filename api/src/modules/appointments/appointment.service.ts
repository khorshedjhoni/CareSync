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
