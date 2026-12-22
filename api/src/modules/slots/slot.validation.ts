import type { RequestHandler } from "express";

import {
  CONSULTATION_MODES,
  type ConsultationMode,
} from "../doctor-verification/doctor-verification.types.js";
import {
  ensurePlainObject,
  rejectUnknownFields,
  validationError,
} from "../users/user.validation.js";

export const SLOT_INPUT_FIELDS = [
  "date",
  "startTime",
  "endTime",
  "feeMinor",
  "mode",
] as const;

// Stripe test-mode probing (current FX) accepted BDT 62.00 but rejected BDT 61.00.
// Use BDT 100.00 as a stable floor above Stripe's FX-dependent minimum.
export const MIN_SLOT_FEE_MINOR = 10_000;
export const MAX_SLOT_FEE_MINOR = 50_000_000;

export type SlotWriteInput = {
  date: string;
  startTime: string;
  endTime: string;
  feeMinor: number;
  mode: ConsultationMode;
};

export type SlotUpdateInput = Partial<SlotWriteInput>;

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    const leapYear =
      (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
    return leapYear ? 29 : 28;
  }

  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function parseSlotDate(value: unknown): string {
  if (typeof value !== "string") {
    throw validationError("Enter the slot date as YYYY-MM-DD.", "date");
  }

  const date = value.trim();
  const match = DATE_PATTERN.exec(date);
  if (!match) {
    throw validationError("Enter a valid slot date as YYYY-MM-DD.", "date");
  }

  const year = Number(match[1] ?? "");
  const month = Number(match[2] ?? "");
  const day = Number(match[3] ?? "");

  if (
    year < 2000 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth(year, month)
  ) {
    throw validationError("Enter a valid calendar date.", "date");
  }

  return date;
}

export function parseSlotTime(
  value: unknown,
  field: "startTime" | "endTime",
): string {
  if (typeof value !== "string") {
    throw validationError(
      `Enter the ${field === "startTime" ? "start" : "end"} time as HH:mm (24-hour).`,
      field,
    );
  }

  const time = value.trim();
  if (!TIME_PATTERN.test(time)) {
    throw validationError(
      `Enter the ${field === "startTime" ? "start" : "end"} time as HH:mm (24-hour).`,
      field,
    );
  }

  return time;
}

export function parseSlotFeeMinor(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value)) {
    throw validationError(
      "Enter the consultation fee in minor BDT units as a whole number.",
      "feeMinor",
    );
  }

  if (value < MIN_SLOT_FEE_MINOR || value > MAX_SLOT_FEE_MINOR) {
    throw validationError(
      "Consultation fee must be at least BDT 100.00 (Stripe minimum charge requirement) and no more than BDT 500,000.00.",
      "feeMinor",
    );
  }

  return value;
}

export function parseSlotMode(value: unknown): ConsultationMode {
  if (
    typeof value !== "string" ||
    !CONSULTATION_MODES.includes(value as ConsultationMode)
  ) {
    throw validationError(
      "Select a valid consultation mode: In-Person or Online.",
      "mode",
    );
  }

  return value as ConsultationMode;
}

export function parseSlotCreateInput(value: unknown): SlotWriteInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, SLOT_INPUT_FIELDS);

  return {
    date: parseSlotDate(input.date),
    startTime: parseSlotTime(input.startTime, "startTime"),
    endTime: parseSlotTime(input.endTime, "endTime"),
    feeMinor: parseSlotFeeMinor(input.feeMinor),
    mode: parseSlotMode(input.mode),
  };
}

export function parseSlotUpdateInput(value: unknown): SlotUpdateInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, SLOT_INPUT_FIELDS);

  const result: SlotUpdateInput = {};
  let hasField = false;

  if (input.date !== undefined) {
    result.date = parseSlotDate(input.date);
    hasField = true;
  }

  if (input.startTime !== undefined) {
    result.startTime = parseSlotTime(input.startTime, "startTime");
    hasField = true;
  }

  if (input.endTime !== undefined) {
    result.endTime = parseSlotTime(input.endTime, "endTime");
    hasField = true;
  }

  if (input.feeMinor !== undefined) {
    result.feeMinor = parseSlotFeeMinor(input.feeMinor);
    hasField = true;
  }

  if (input.mode !== undefined) {
    result.mode = parseSlotMode(input.mode);
    hasField = true;
  }

  if (!hasField) {
    throw validationError("Provide at least one field to update.");
  }

  return result;
}

export const validateSlotCreateInput: RequestHandler = (req, res, next) => {
  try {
    res.locals.validatedBody = parseSlotCreateInput(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateSlotUpdateInput: RequestHandler = (req, res, next) => {
  try {
    res.locals.validatedBody = parseSlotUpdateInput(req.body);
    next();
  } catch (error) {
    next(error);
  }
};
