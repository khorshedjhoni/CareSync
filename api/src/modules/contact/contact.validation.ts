import type { RequestHandler } from "express";

import {
  ensurePlainObject,
  hasControlCharacters,
  parseEmail,
  parseName,
  rejectUnknownFields,
  validationError,
} from "../users/user.validation.js";

const CONTACT_FIELDS = ["name", "email", "subject", "message"] as const;

const MAX_SUBJECT_LENGTH = 120;
const MIN_MESSAGE_LENGTH = 10;
const MAX_MESSAGE_LENGTH = 2000;

export type ContactInput = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

function parseBoundedText(
  value: unknown,
  field: "subject" | "message",
  minLength: number,
  maxLength: number,
): string {
  if (typeof value !== "string") {
    throw validationError(
      field === "subject"
        ? "Enter a subject."
        : "Enter a message.",
      field,
    );
  }

  if (hasControlCharacters(value)) {
    throw validationError(
      field === "subject"
        ? "Subject contains unsupported characters."
        : "Message contains unsupported characters.",
      field,
    );
  }

  const text = value.trim();
  if (text.length < minLength || text.length > maxLength) {
    throw validationError(
      `${field === "subject" ? "Subject" : "Message"} must be between ${minLength} and ${maxLength} characters long.`,
      field,
    );
  }

  return text;
}

export function parseContactInput(value: unknown): ContactInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, CONTACT_FIELDS);

  const name = parseName(input.name);
  const email = parseEmail(input.email);
  const subject = parseBoundedText(input.subject, "subject", 3, MAX_SUBJECT_LENGTH);
  const message = parseBoundedText(
    input.message,
    "message",
    MIN_MESSAGE_LENGTH,
    MAX_MESSAGE_LENGTH,
  );

  return { name, email, subject, message };
}

export const validateContactInput: RequestHandler = (req, res, next) => {
  try {
    res.locals.validatedBody = parseContactInput(req.body);
    next();
  } catch (error) {
    next(error);
  }
};
