import { ObjectId, type ClientSession } from "mongodb";

import { AppError } from "../../lib/http-error.js";
import { validationError } from "../users/user.validation.js";
import { findUserById } from "../users/users.repository.js";
import type { UserDocument } from "../users/user.types.js";
import type { ConsultationMode } from "../doctor-verification/doctor-verification.types.js";
import { runInTransaction } from "../../db/transactions.js";
import { releaseExpiredHolds } from "../appointments/appointment.cleanup.js";
import * as scheduleRepository from "./schedule.repository.js";
import * as slotRepository from "./slot.repository.js";
import { resolveSlotSchedule } from "./slot-time.js";
import type {
  PublicDoctorAvailability,
  PublicSlotView,
  SlotRecord,
  SlotView,
} from "./slot.types.js";
import type { SlotUpdateInput, SlotWriteInput } from "./slot.validation.js";

type SlotDoctorContext = {
  id: ObjectId;
  name: string;
  clinicAffiliation: string | null;
  modes: ConsultationMode[];
};

function assertEligibleDoctor(user: UserDocument | null): UserDocument {
  if (!user) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  if (user.role !== "DOCTOR") {
    throw new AppError(
      403,
      "FORBIDDEN",
      "This resource requires an approved doctor.",
    );
  }

  if (user.accountStatus !== "Active") {
    throw new AppError(
      403,
      "ACCOUNT_SUSPENDED",
      "This account is not active.",
    );
  }

  if (
    !user.doctorApplication ||
    user.doctorApplication.status !== "Approved"
  ) {
    throw new AppError(
      403,
      "INELIGIBLE_DOCTOR",
      "This doctor is not eligible for this resource.",
    );
  }

  return user;
}

function toDoctorContext(user: UserDocument): SlotDoctorContext {
  const details = user.doctorApplication?.details;
  if (!details) {
    throw new AppError(
      403,
      "INELIGIBLE_DOCTOR",
      "This doctor is not eligible for this resource.",
    );
  }

  return {
    id: user._id,
    name: user.name,
    clinicAffiliation: details.clinicAffiliation,
    modes: details.modes,
  };
}

function assertSlotModeAllowed(
  context: SlotDoctorContext,
  mode: ConsultationMode,
): void {
  if (!context.modes.includes(mode)) {
    throw validationError(
      "This consultation mode is not enabled on your approved profile.",
      "mode",
    );
  }

  if (mode === "In-Person" && !context.clinicAffiliation) {
    throw validationError(
      "Add a clinic affiliation to your approved profile before offering In-Person slots.",
      "mode",
    );
  }
}

async function assertSlotMutable(
  slot: SlotRecord,
  session: ClientSession,
): Promise<void> {
  if (
    slot.status !== "available" ||
    slot.reservationId !== null ||
    slot.appointmentId !== null ||
    slot.holdExpiresAt !== null
  ) {
    throw new AppError(
      409,
      "CONFLICT",
      "Only available slots without an active hold or booking can be changed or removed.",
    );
  }

  const hasActiveAppointment =
    await slotRepository.hasActiveAppointmentForSlot(slot._id, session);
  if (hasActiveAppointment) {
    throw new AppError(
      409,
      "CONFLICT",
      "This slot is referenced by an active appointment and cannot be changed or removed.",
    );
  }
}

function toPublicSlotView(
  record: SlotRecord,
  context: SlotDoctorContext,
): PublicSlotView {
  return {
    id: record._id.toHexString(),
    doctorId: record.doctorId.toHexString(),
    doctorName: context.name,
    date: record.date,
    startTime: record.startTime,
    endTime: record.endTime,
    startAt: record.startAt.toISOString(),
    endAt: record.endAt.toISOString(),
    feeMinor: record.feeMinor,
    currency: record.currency,
    mode: record.mode,
    status: record.status,
    clinicAffiliation: context.clinicAffiliation,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function toSlotView(
  record: SlotRecord,
  context: SlotDoctorContext,
): SlotView {
  return {
    ...toPublicSlotView(record, context),
    holdExpiresAt: record.holdExpiresAt
      ? record.holdExpiresAt.toISOString()
      : null,
  };
}

export async function listMySlots(userId: ObjectId): Promise<SlotView[]> {
  const doctor = assertEligibleDoctor(await findUserById(userId));
  const context = toDoctorContext(doctor);
  await releaseExpiredHolds();
  const records = await slotRepository.findSlotsByDoctor(userId);
  return records.map((record) => toSlotView(record, context));
}

export async function getPublicDoctorAvailability(
  doctorId: ObjectId,
): Promise<PublicDoctorAvailability> {
  const user = await findUserById(doctorId);
  if (
    !user ||
    user.role !== "DOCTOR" ||
    user.accountStatus !== "Active" ||
    !user.doctorApplication ||
    user.doctorApplication.status !== "Approved"
  ) {
    throw new AppError(
      404,
      "NOT_FOUND",
      "Doctor availability was not found.",
    );
  }

  const details = user.doctorApplication.details;
  const context = toDoctorContext(user);
  await releaseExpiredHolds();
  const records = await slotRepository.findPublicAvailableSlots(
    doctorId,
    new Date(),
  );

  return {
    doctor: {
      id: user._id.toHexString(),
      name: user.name,
      professionalName: details.professionalName,
      specialtyOrDepartment: details.specialtyOrDepartment,
      clinicAffiliation: details.clinicAffiliation,
      city: details.city,
      modes: details.modes,
      badgeStatus:
        user.verificationBadge?.status === "Granted"
          ? "Granted"
          : "NotGranted",
      demo: user.demo === true,
    },
    slots: records.map((record) => toPublicSlotView(record, context)),
  };
}

export async function createSlot(
  userId: ObjectId,
  input: SlotWriteInput,
): Promise<SlotView> {
  const result = await runInTransaction(async (session) => {
    const doctor = assertEligibleDoctor(await findUserById(userId, session));
    const context = toDoctorContext(doctor);
    assertSlotModeAllowed(context, input.mode);
    const schedule = resolveSlotSchedule(
      input.date,
      input.startTime,
      input.endTime,
    );

    await scheduleRepository.incrementScheduleVersionForDate(
      doctor._id,
      schedule.date,
      session,
    );

    const overlaps = await slotRepository.hasOverlappingSlot(
      doctor._id,
      schedule.startAt,
      schedule.endAt,
      null,
      session,
    );
    if (overlaps) {
      throw new AppError(
        409,
        "CONFLICT",
        "This slot overlaps another slot for the same doctor and date. Choose a different time.",
        { field: "startTime" },
      );
    }

    const now = new Date();
    const record: SlotRecord = {
      _id: new ObjectId(),
      doctorId: doctor._id,
      date: schedule.date,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      startAt: schedule.startAt,
      endAt: schedule.endAt,
      feeMinor: input.feeMinor,
      currency: "BDT",
      mode: input.mode,
      status: "available",
      reservationId: null,
      appointmentId: null,
      holdExpiresAt: null,
      createdAt: now,
      updatedAt: now,
    };

    await slotRepository.insertSlot(record, session);
    return { record, context };
  });

  return toSlotView(result.record, result.context);
}

export async function updateSlot(
  userId: ObjectId,
  slotId: ObjectId,
  input: SlotUpdateInput,
): Promise<SlotView> {
  const result = await runInTransaction(async (session) => {
    const doctor = assertEligibleDoctor(await findUserById(userId, session));
    const context = toDoctorContext(doctor);
    const existing = await slotRepository.findSlotForDoctorById(
      slotId,
      doctor._id,
      session,
    );
    if (!existing) {
      throw new AppError(404, "NOT_FOUND", "This slot does not exist.");
    }

    await assertSlotMutable(existing, session);

    const finalMode = input.mode ?? existing.mode;
    assertSlotModeAllowed(context, finalMode);
    const schedule = resolveSlotSchedule(
      input.date ?? existing.date,
      input.startTime ?? existing.startTime,
      input.endTime ?? existing.endTime,
    );

    const affectedDates = Array.from(
      new Set([existing.date, schedule.date]),
    ).sort();
    for (const date of affectedDates) {
      await scheduleRepository.incrementScheduleVersionForDate(
        doctor._id,
        date,
        session,
      );
    }

    const overlaps = await slotRepository.hasOverlappingSlot(
      doctor._id,
      schedule.startAt,
      schedule.endAt,
      existing._id,
      session,
    );
    if (overlaps) {
      throw new AppError(
        409,
        "CONFLICT",
        "This slot would overlap another slot for the same doctor and date. Choose a different time.",
        { field: "startTime" },
      );
    }

    const updated = await slotRepository.updateAvailableSlot(
      existing._id,
      doctor._id,
      {
        date: schedule.date,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        startAt: schedule.startAt,
        endAt: schedule.endAt,
        feeMinor: input.feeMinor ?? existing.feeMinor,
        mode: finalMode,
        updatedAt: new Date(),
      },
      session,
    );

    if (!updated) {
      throw new AppError(
        409,
        "CONFLICT",
        "This slot changed in another session. Please refresh and try again.",
      );
    }

    return { record: updated, context };
  });

  return toSlotView(result.record, result.context);
}

export async function deleteSlot(
  userId: ObjectId,
  slotId: ObjectId,
): Promise<{ success: true }> {
  await runInTransaction(async (session) => {
    const doctor = assertEligibleDoctor(await findUserById(userId, session));
    const existing = await slotRepository.findSlotForDoctorById(
      slotId,
      doctor._id,
      session,
    );
    if (!existing) {
      throw new AppError(404, "NOT_FOUND", "This slot does not exist.");
    }

    await assertSlotMutable(existing, session);

    await scheduleRepository.incrementScheduleVersionForDate(
      doctor._id,
      existing.date,
      session,
    );

    const deleted = await slotRepository.deleteAvailableSlot(
      existing._id,
      doctor._id,
      session,
    );
    if (!deleted) {
      throw new AppError(
        409,
        "CONFLICT",
        "This slot changed in another session. Please refresh and try again.",
      );
    }
  });

  return { success: true };
}
