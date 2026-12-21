import type { RequestHandler } from "express";

import {
  ensurePlainObject,
  parseName,
  rejectUnknownFields,
  validationError,
} from "../users/user.validation.js";

const PROFILE_UPDATE_FIELDS = ["name", "bio", "phone"] as const;
const AVATAR_UPLOAD_FIELDS = ["imageDataUrl"] as const;
const MAX_BIO_LENGTH = 500;
const MAX_PHONE_LENGTH = 30;
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const MAX_AVATAR_DATA_URL_LENGTH = 3_000_000;
const PHONE_PATTERN = /^\+?[0-9().\- ]+$/;
const AVATAR_DATA_URL_PATTERN =
  /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export type ProfileUpdateInput = {
  name?: string;
  bio?: string | null;
  phone?: string | null;
};

export type AvatarMimeType = "image/jpeg" | "image/png" | "image/webp";

export type ValidatedAvatar = {
  bytes: Buffer;
  base64: string;
  mimeType: AvatarMimeType;
  extension: "jpg" | "png" | "webp";
};

function hasDisallowedControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if ((code <= 0x1f && code !== 0x0a && code !== 0x09) || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function parseBio(value: unknown): string | null {
  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw validationError("Bio must be text.", "bio");
  }

  const normalized = value.replace(/\r\n?/g, "\n");
  if (hasDisallowedControlCharacters(normalized)) {
    throw validationError("Bio contains unsupported characters.", "bio");
  }

  const bio = normalized.trim();
  if (bio.length === 0) {
    return null;
  }

  if (Array.from(bio).length > MAX_BIO_LENGTH) {
    throw validationError(
      `Bio must be ${MAX_BIO_LENGTH} characters or fewer.`,
      "bio",
    );
  }

  return bio;
}

export function parsePhone(value: unknown): string | null {
  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw validationError("Enter a valid phone number.", "phone");
  }

  const phone = value.trim();
  if (phone.length === 0) {
    return null;
  }

  if (phone.length > MAX_PHONE_LENGTH || !PHONE_PATTERN.test(phone)) {
    throw validationError(
      "Enter a valid phone number using digits, spaces, and + ( ) - . only.",
      "phone",
    );
  }

  const digitCount = phone.replace(/\D/g, "").length;
  if (digitCount < 6 || digitCount > 15) {
    throw validationError(
      "Phone number must contain between 6 and 15 digits.",
      "phone",
    );
  }

  return phone;
}

export function parseProfileUpdateInput(value: unknown): ProfileUpdateInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, PROFILE_UPDATE_FIELDS);

  const update: ProfileUpdateInput = {};

  if (Object.hasOwn(input, "name")) {
    update.name = parseName(input.name);
  }

  if (Object.hasOwn(input, "bio")) {
    update.bio = parseBio(input.bio);
  }

  if (Object.hasOwn(input, "phone")) {
    update.phone = parsePhone(input.phone);
  }

  if (Object.keys(update).length === 0) {
    throw validationError(
      "Provide at least one profile field to update: name, bio, or phone.",
    );
  }

  return update;
}

function detectImageMimeType(bytes: Buffer): AvatarMimeType | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    bytes.length >= PNG_SIGNATURE.length &&
    bytes.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
    bytes.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }

  return null;
}

function extensionForMimeType(mimeType: AvatarMimeType): "jpg" | "png" | "webp" {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
  }
}

export function parseAvatarDataUrl(value: unknown): ValidatedAvatar {
  if (typeof value !== "string" || value.length === 0) {
    throw validationError(
      "Choose a JPEG, PNG, or WebP image to upload.",
      "imageDataUrl",
    );
  }

  if (value.length > MAX_AVATAR_DATA_URL_LENGTH) {
    throw validationError(
      "Profile photo must be 2 MB or smaller.",
      "imageDataUrl",
    );
  }

  const match = AVATAR_DATA_URL_PATTERN.exec(value);
  if (!match) {
    throw validationError(
      "Choose a valid JPEG, PNG, or WebP image to upload.",
      "imageDataUrl",
    );
  }

  const declaredMimeType = match[1] as AvatarMimeType;
  const base64 = match[2];

  if (!base64 || base64.length % 4 !== 0) {
    throw validationError(
      "Choose a valid JPEG, PNG, or WebP image to upload.",
      "imageDataUrl",
    );
  }

  let bytes: Buffer;
  try {
    bytes = Buffer.from(base64, "base64");
  } catch {
    throw validationError(
      "Choose a valid JPEG, PNG, or WebP image to upload.",
      "imageDataUrl",
    );
  }

  if (bytes.length === 0) {
    throw validationError(
      "Choose a valid JPEG, PNG, or WebP image to upload.",
      "imageDataUrl",
    );
  }

  if (bytes.length > MAX_AVATAR_BYTES) {
    throw validationError(
      "Profile photo must be 2 MB or smaller.",
      "imageDataUrl",
    );
  }

  const detectedMimeType = detectImageMimeType(bytes);
  if (!detectedMimeType || detectedMimeType !== declaredMimeType) {
    throw validationError(
      "The uploaded file is not a valid JPEG, PNG, or WebP image.",
      "imageDataUrl",
    );
  }

  return {
    bytes,
    base64,
    mimeType: detectedMimeType,
    extension: extensionForMimeType(detectedMimeType),
  };
}

export function parseAvatarUploadInput(value: unknown): ValidatedAvatar {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, AVATAR_UPLOAD_FIELDS);

  return parseAvatarDataUrl(input.imageDataUrl);
}

export const validateProfileUpdateInput: RequestHandler = (req, res, next) => {
  try {
    res.locals.validatedBody = parseProfileUpdateInput(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateAvatarUploadInput: RequestHandler = (req, res, next) => {
  try {
    res.locals.validatedAvatar = parseAvatarUploadInput(req.body);
    next();
  } catch (error) {
    next(error);
  }
};
