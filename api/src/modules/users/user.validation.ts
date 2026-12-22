import { AppError } from "../../lib/http-error.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function hasControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function validationError(message: string, field?: string): AppError {
  return new AppError(
    400,
    "VALIDATION_ERROR",
    message,
    field === undefined ? undefined : { field },
  );
}

export function ensurePlainObject(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw validationError("Request body must be a JSON object.");
  }

  return value as Record<string, unknown>;
}

export function rejectUnknownFields(
  input: Record<string, unknown>,
  allowedFields: readonly string[],
): void {
  const allowed = new Set(allowedFields);

  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) {
      throw validationError("The request includes unsupported fields.");
    }
  }
}

export function parseName(value: unknown): string {
  if (typeof value !== "string") {
    throw validationError("Enter your full name.", "name");
  }

  if (hasControlCharacters(value)) {
    throw validationError("Name contains unsupported characters.", "name");
  }

  const name = value.trim().replace(/\s+/g, " ");
  const length = Array.from(name).length;

  if (length < 2 || length > 100) {
    throw validationError(
      "Name must be between 2 and 100 characters long.",
      "name",
    );
  }

  return name;
}

export function parseEmail(value: unknown): string {
  if (typeof value !== "string") {
    throw validationError("Enter a valid email address.", "email");
  }

  if (hasControlCharacters(value)) {
    throw validationError("Enter a valid email address.", "email");
  }

  const email = value.trim().toLowerCase();

  if (
    email.length === 0 ||
    email.length > 254 ||
    !EMAIL_PATTERN.test(email)
  ) {
    throw validationError("Enter a valid email address.", "email");
  }

  return email;
}

export function parsePassword(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw validationError("Enter a password.", "password");
  }

  if (value.length < 6) {
    throw validationError(
      "Password must be at least 6 characters long.",
      "password",
    );
  }

  if (!/[A-Z]/.test(value) || !/[a-z]/.test(value)) {
    throw validationError(
      "Password must include at least one uppercase letter and one lowercase letter.",
      "password",
    );
  }

  if (Buffer.byteLength(value, "utf8") > 72) {
    throw validationError(
      "Password is too long. Use at most 72 characters.",
      "password",
    );
  }

  return value;
}

export function parseLoginPassword(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw validationError("Enter your password.", "password");
  }

  if (Buffer.byteLength(value, "utf8") > 72) {
    throw validationError(
      "Enter a valid email and password.",
      "password",
    );
  }

  return value;
}

export function parseOptionalHttpsUrl(value: unknown): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw validationError(
      "Profile image URL must be a valid HTTPS URL.",
      "profileImageUrl",
    );
  }

  const candidate = value.trim();
  if (candidate.length === 0) {
    return null;
  }

  if (
    candidate.length > 2048 ||
    /\s/.test(candidate) ||
    hasControlCharacters(candidate)
  ) {
    throw validationError(
      "Profile image URL must be a valid HTTPS URL.",
      "profileImageUrl",
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw validationError(
      "Profile image URL must be a valid HTTPS URL.",
      "profileImageUrl",
    );
  }

  if (
    parsed.protocol !== "https:" ||
    !parsed.hostname ||
    parsed.username.length > 0 ||
    parsed.password.length > 0 ||
    parsed.href.length > 2048
  ) {
    throw validationError(
      "Profile image URL must be a valid HTTPS URL.",
      "profileImageUrl",
    );
  }

  return parsed.href;
}
