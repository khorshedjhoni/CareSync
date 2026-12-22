import type { RequestHandler } from "express";
import { ObjectId } from "mongodb";

import {
  ensurePlainObject,
  rejectUnknownFields,
  validationError,
} from "../users/user.validation.js";

export const APPOINTMENT_CREATE_FIELDS = ["slotId", "symptomNote"] as const;
export const APPOINTMENT_ATTENDANCE_FIELDS = ["attendance"] as const;

export const MIN_SYMPTOM_NOTE_LENGTH = 10;
export const MAX_SYMPTOM_NOTE_LENGTH = 2000;

export type AppointmentCreateInput = {
  slotId: ObjectId;
  symptomNote: string;
};

function parseAppointmentSlotId(value: unknown): ObjectId {
  if (typeof value !== "string" || !ObjectId.isValid(value)) {
    throw validationError("Choose a valid appointment slot.", "slotId");
  }

  return new ObjectId(value);
}

function hasDisallowedControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code === 0x7f) {
      return true;
    }

    if (code < 0x20 && code !== 0x0a && code !== 0x09) {
      return true;
    }
  }

  return false;
}

function parseSymptomNote(value: unknown): string {
  if (typeof value !== "string") {
    throw validationError(
      "Describe your symptoms before booking this appointment.",
      "symptomNote",
    );
  }

  const normalized = value.replace(/\r\n?/g, "\n").trim();

  if (normalized.length < MIN_SYMPTOM_NOTE_LENGTH) {
    throw validationError(
      `Describe your symptoms in at least ${MIN_SYMPTOM_NOTE_LENGTH} characters.`,
      "symptomNote",
    );
  }

  if (normalized.length > MAX_SYMPTOM_NOTE_LENGTH) {
    throw validationError(
      `Keep your symptom note to ${MAX_SYMPTOM_NOTE_LENGTH} characters or fewer.`,
      "symptomNote",
    );
  }

  if (hasDisallowedControlCharacters(normalized)) {
    throw validationError(
      "Symptom notes contain unsupported characters.",
      "symptomNote",
    );
  }

  return normalized;
}

export function parseAppointmentCreateInput(
  value: unknown,
): AppointmentCreateInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, APPOINTMENT_CREATE_FIELDS);

  return {
    slotId: parseAppointmentSlotId(input.slotId),
    symptomNote: parseSymptomNote(input.symptomNote),
  };
}

export const validateAppointmentCreateInput: RequestHandler = (
  req,
  res,
  next,
) => {
  try {
    res.locals.validatedBody = parseAppointmentCreateInput(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export type AppointmentAttendanceInput = {
  attendance: "Present" | "Absent";
};

export function parseAppointmentAttendanceInput(
  value: unknown,
): AppointmentAttendanceInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, APPOINTMENT_ATTENDANCE_FIELDS);

  if (input.attendance !== "Present" && input.attendance !== "Absent") {
    throw validationError(
      "Attendance must be Present or Absent.",
      "attendance",
    );
  }

  return { attendance: input.attendance };
}

export const validateAppointmentAttendanceInput: RequestHandler = (
  _req,
  res,
  next,
) => {
  try {
    res.locals.validatedBody = parseAppointmentAttendanceInput(_req.body);
    next();
  } catch (error) {
    next(error);
  }
};
