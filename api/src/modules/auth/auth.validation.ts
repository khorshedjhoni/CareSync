import type { RequestHandler } from "express";

import {
  ensurePlainObject,
  parseEmail,
  parseLoginPassword,
  parseName,
  parseOptionalHttpsUrl,
  parsePassword,
  rejectUnknownFields,
  validationError,
} from "../users/user.validation.js";

export type RegisterRole = "PATIENT" | "DOCTOR";

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
  role: RegisterRole;
  profileImageUrl: string | null;
};

export type LoginInput = {
  email: string;
  password: string;
};

const REGISTER_FIELDS = [
  "name",
  "email",
  "password",
  "role",
  "profileImageUrl",
] as const;

const LOGIN_FIELDS = ["email", "password"] as const;

export function parseRegisterInput(value: unknown): RegisterInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, REGISTER_FIELDS);

  const name = parseName(input.name);
  const email = parseEmail(input.email);
  const password = parsePassword(input.password);

  if (typeof input.role !== "string") {
    throw validationError(
      "Select a valid account type: Patient or Doctor.",
      "role",
    );
  }

  const role = input.role.trim().toUpperCase();
  if (role !== "PATIENT" && role !== "DOCTOR") {
    throw validationError(
      "Select a valid account type: Patient or Doctor.",
      "role",
    );
  }

  const profileImageUrl = parseOptionalHttpsUrl(input.profileImageUrl);

  return {
    name,
    email,
    password,
    role,
    profileImageUrl,
  };
}

export function parseLoginInput(value: unknown): LoginInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, LOGIN_FIELDS);

  return {
    email: parseEmail(input.email),
    password: parseLoginPassword(input.password),
  };
}

export const validateRegisterInput: RequestHandler = (req, res, next) => {
  try {
    res.locals.validatedBody = parseRegisterInput(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateLoginInput: RequestHandler = (req, res, next) => {
  try {
    res.locals.validatedBody = parseLoginInput(req.body);
    next();
  } catch (error) {
    next(error);
  }
};
