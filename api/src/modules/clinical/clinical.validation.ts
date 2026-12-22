import type { RequestHandler } from "express";

import {
  ensurePlainObject,
  rejectUnknownFields,
  validationError,
} from "../users/user.validation.js";
import type { PrescriptionItem } from "./clinical.types.js";

const NOTE_FIELDS = ["diagnosisSummary", "observations", "advice", "followUp"] as const;
const PRESCRIPTION_FIELDS = ["items", "additionalNotes"] as const;
const ITEM_FIELDS = ["medicine", "dosage", "frequency", "duration", "instructions"] as const;

function asTrimmedString(value: unknown, field: string, message: string, max: number): string {
  if (typeof value !== "string") {
    throw validationError(message, field);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw validationError(message, field);
  }
  if (trimmed.length > max) {
    throw validationError(`${field} is too long.`, field);
  }
  return trimmed;
}

function asOptionalString(value: unknown, field: string, max: number): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value !== "string") {
    throw validationError(`${field} must be text.`, field);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) {
    throw validationError(`${field} is too long.`, field);
  }
  return trimmed;
}

export type ConsultationNoteInput = {
  diagnosisSummary: string;
  observations: string;
  advice: string;
  followUp: string | null;
};

export type PrescriptionInput = {
  items: PrescriptionItem[];
  additionalNotes: string | null;
};

export function parseConsultationNoteInput(value: unknown): ConsultationNoteInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, NOTE_FIELDS);
  return {
    diagnosisSummary: asTrimmedString(input.diagnosisSummary, "diagnosisSummary", "Diagnosis summary is required.", 1000),
    observations: asTrimmedString(input.observations, "observations", "Observations are required.", 2000),
    advice: asTrimmedString(input.advice, "advice", "Advice is required.", 2000),
    followUp: asOptionalString(input.followUp, "followUp", 1000),
  };
}

function parsePrescriptionItem(value: unknown, index: number): PrescriptionItem {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, ITEM_FIELDS);
  const p = `items[${index}]`;
  return {
    medicine: asTrimmedString(input.medicine, `${p}.medicine`, "Medicine name is required.", 120),
    dosage: asTrimmedString(input.dosage, `${p}.dosage`, "Dosage is required.", 120),
    frequency: asTrimmedString(input.frequency, `${p}.frequency`, "Frequency is required.", 120),
    duration: asTrimmedString(input.duration, `${p}.duration`, "Duration is required.", 120),
    instructions: asOptionalString(input.instructions, `${p}.instructions`, 300),
  };
}

export function parsePrescriptionInput(value: unknown): PrescriptionInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, PRESCRIPTION_FIELDS);
  if (!Array.isArray(input.items) || input.items.length < 1) {
    throw validationError("At least one prescription item is required.", "items");
  }
  if (input.items.length > 20) {
    throw validationError("Too many prescription items.", "items");
  }
  return {
    items: input.items.map((item, index) => parsePrescriptionItem(item, index)),
    additionalNotes: asOptionalString(input.additionalNotes, "additionalNotes", 2000),
  };
}

export const validateConsultationNoteInput: RequestHandler = (_req, res, next) => {
  try {
    res.locals.validatedBody = parseConsultationNoteInput(_req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export const validatePrescriptionInput: RequestHandler = (_req, res, next) => {
  try {
    res.locals.validatedBody = parsePrescriptionInput(_req.body);
    next();
  } catch (error) {
    next(error);
  }
};
