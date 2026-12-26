import type { RequestHandler } from "express";

import {
  ensurePlainObject,
  parseName,
  rejectUnknownFields,
  validationError,
} from "../users/user.validation.js";
import { findActiveDepartments } from "../taxonomy/taxonomy.repository.js";
import {
  CONSULTATION_MODES,
  type ConsultationMode,
  type DoctorApplicationInput,
} from "./doctor-verification.types.js";

const APPLICATION_FIELDS = [
  "professionalName",
  "specialtyOrDepartment",
  "medicalLicense",
  "qualifications",
  "experience",
  "clinicAffiliation",
  "city",
  "modes",
] as const;

const MAX_SPECIALTY_LENGTH = 100;
const MAX_LICENSE_LENGTH = 200;
const MIN_EXPERIENCE_LENGTH = 10;
const MAX_EXPERIENCE_LENGTH = 1000;
const MAX_QUALIFICATIONS = 20;

export const MAX_LICENSE_DOCUMENT_BYTES = 4 * 1024 * 1024;
const MAX_FILE_NAME_LENGTH = 255;

export type LicenseDocumentMimeType =
  | "application/pdf"
  | "image/jpeg"
  | "image/png";

const ACCEPTED_LICENSE_MIME_TYPES: readonly LicenseDocumentMimeType[] = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

export type ValidatedLicenseDocument = {
  fileName: string;
  mimeType: LicenseDocumentMimeType;
  bytes: Buffer;
};

function parseOptionalText(
  value: unknown,
  field: "clinicAffiliation" | "city",
  maxLength: number,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw validationError(
      `${field === "clinicAffiliation" ? "Clinic affiliation" : "City"} must be text.`,
      field,
    );
  }

  const text = value.trim();
  if (text.length > maxLength) {
    throw validationError(
      `${field === "clinicAffiliation" ? "Clinic affiliation" : "City"} must be ${maxLength} characters or fewer.`,
      field,
    );
  }

  if (text.length === 0) {
    return null;
  }

  return text;
}

function parseModes(value: unknown): ConsultationMode[] {
  if (!Array.isArray(value)) {
    throw validationError("Modes must be an array.", "modes");
  }

  if (value.length === 0) {
    throw validationError("Select at least one consultation mode.", "modes");
  }

  const modes: ConsultationMode[] = [];
  for (const item of value) {
    if (
      typeof item !== "string" ||
      !CONSULTATION_MODES.includes(item as ConsultationMode)
    ) {
      throw validationError(
        "Select a valid consultation mode: In-Person or Online.",
        "modes",
      );
    }
    if (!modes.includes(item as ConsultationMode)) {
      modes.push(item as ConsultationMode);
    }
  }

  return modes;
}

function parseQualifications(value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw validationError("Qualifications must be an array.", "qualifications");
  }

  if (value.length > MAX_QUALIFICATIONS) {
    throw validationError(
      `Provide at most ${MAX_QUALIFICATIONS} qualifications.`,
      "qualifications",
    );
  }

  const qualifications: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") {
      throw validationError("Each qualification must be text.", "qualifications");
    }

    const qualification = item.trim();
    if (qualification.length < 2 || qualification.length > 100) {
      throw validationError(
        "Each qualification must be between 2 and 100 characters long.",
        "qualifications",
      );
    }

    if (qualifications.includes(qualification)) {
      throw validationError(
        "Each qualification must be unique.",
        "qualifications",
      );
    }

    qualifications.push(qualification);
  }

  return qualifications;
}

function parseExperience(value: unknown): string {
  if (typeof value !== "string") {
    throw validationError("Experience must be text.", "experience");
  }

  const experience = value.trim();
  if (experience.length < MIN_EXPERIENCE_LENGTH || experience.length > MAX_EXPERIENCE_LENGTH) {
    throw validationError(
      `Experience must be between ${MIN_EXPERIENCE_LENGTH} and ${MAX_EXPERIENCE_LENGTH} characters long.`,
      "experience",
    );
  }

  return experience;
}

export async function parseDoctorApplicationInput(value: unknown): Promise<DoctorApplicationInput> {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, APPLICATION_FIELDS);

  const professionalName = parseName(input.professionalName);
  const specialtyOrDepartmentRaw = input.specialtyOrDepartment;
  if (typeof specialtyOrDepartmentRaw !== "string") {
    throw validationError("Select a specialty or department.", "specialtyOrDepartment");
  }
  const specialtyOrDepartment = specialtyOrDepartmentRaw.trim();
  if (
    specialtyOrDepartment.length < 2 ||
    specialtyOrDepartment.length > MAX_SPECIALTY_LENGTH
  ) {
    throw validationError(
      `Specialty or department must be between 2 and ${MAX_SPECIALTY_LENGTH} characters long.`,
      "specialtyOrDepartment",
    );
  }

  const activeDepartments = await findActiveDepartments();
  const matched = activeDepartments.find(
    (department) => department.name.trim().toLowerCase() === specialtyOrDepartment.toLowerCase(),
  );
  if (!matched) {
    throw validationError("Select a department from the active departments list.", "specialtyOrDepartment");
  }

  const medicalLicenseRaw = input.medicalLicense;
  if (typeof medicalLicenseRaw !== "string") {
    throw validationError("Enter medical license information.", "medicalLicense");
  }
  const medicalLicense = medicalLicenseRaw.trim();
  if (medicalLicense.length < 1 || medicalLicense.length > MAX_LICENSE_LENGTH) {
    throw validationError(
      `Medical license information must be 1 to ${MAX_LICENSE_LENGTH} characters long.`,
      "medicalLicense",
    );
  }

  return {
    professionalName,
    specialtyOrDepartment: matched.name,
    medicalLicense,
    qualifications: parseQualifications(input.qualifications),
    experience: parseExperience(input.experience),
    clinicAffiliation: parseOptionalText(
      input.clinicAffiliation,
      "clinicAffiliation",
      100,
    ),
    city: parseOptionalText(input.city, "city", 100),
    modes: parseModes(input.modes),
  };
}

export function parseRejectFeedback(value: unknown): string {
  if (typeof value !== "string") {
    throw validationError("Enter rejection feedback.", "feedback");
  }

  const feedback = value.trim();
  if (feedback.length < 10 || feedback.length > 500) {
    throw validationError(
      "Rejection feedback must be between 10 and 500 characters long.",
      "feedback",
    );
  }

  return feedback;
}

export const validateDoctorApplicationInput: RequestHandler = async (req, res, next) => {
  try {
    res.locals.validatedBody = await parseDoctorApplicationInput(req.body);
    next();
  } catch (error) {
    next(error);
  }
};

export const validateRejectFeedbackInput: RequestHandler = (req, res, next) => {
  try {
    const input = ensurePlainObject(req.body);
    rejectUnknownFields(input, ["feedback"]);
    res.locals.validatedBody = {
      feedback: parseRejectFeedback(input.feedback),
    };
    next();
  } catch (error) {
    next(error);
  }
};

function parseLicenseFileName(value: unknown): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw validationError("The uploaded file is missing a file name.", "fileName");
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw validationError("The uploaded file name is invalid.", "fileName");
  }

  const fileName = decoded.trim();
  if (fileName.length < 1 || fileName.length > MAX_FILE_NAME_LENGTH) {
    throw validationError(
      `File name must be 1 to ${MAX_FILE_NAME_LENGTH} characters long.`,
      "fileName",
    );
  }

  return fileName;
}

function parseDeclaredLicenseMimeType(value: unknown): LicenseDocumentMimeType {
  if (typeof value !== "string") {
    throw validationError("Choose a PDF, JPEG, or PNG file.", "mimeType");
  }

  const mimeType = (value.split(";")[0] ?? "").trim().toLowerCase();
  if (!ACCEPTED_LICENSE_MIME_TYPES.includes(mimeType as LicenseDocumentMimeType)) {
    throw validationError("Choose a PDF, JPEG, or PNG file.", "mimeType");
  }

  return mimeType as LicenseDocumentMimeType;
}

export function parseLicenseDocumentUpload(
  rawFileName: unknown,
  rawMimeType: unknown,
  rawBody: unknown,
): ValidatedLicenseDocument {
  const fileName = parseLicenseFileName(rawFileName);
  const mimeType = parseDeclaredLicenseMimeType(rawMimeType);

  if (!Buffer.isBuffer(rawBody)) {
    throw validationError("Choose a PDF, JPEG, or PNG file.", "mimeType");
  }

  if (rawBody.length === 0) {
    throw validationError("The file is empty.", "imageDataUrl");
  }

  if (rawBody.length > MAX_LICENSE_DOCUMENT_BYTES) {
    throw validationError(
      "License documents must be 4 MB or smaller.",
      "imageDataUrl",
    );
  }

  const detectedMimeType = detectLicenseDocumentMimeType(rawBody);
  if (!detectedMimeType || detectedMimeType !== mimeType) {
    throw validationError(
      "The file content does not match the selected type.",
      "imageDataUrl",
    );
  }

  return { fileName, mimeType: detectedMimeType, bytes: rawBody };
}

export function detectLicenseDocumentMimeType(
  bytes: Buffer,
): LicenseDocumentMimeType | null {
  if (bytes.subarray(0, 5).toString("ascii") === "%PDF-") {
    return "application/pdf";
  }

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

  return null;
}

export const validateLicenseDocumentInput: RequestHandler = (req, res, next) => {
  try {
    res.locals.validatedBody = parseLicenseDocumentUpload(
      req.headers["x-file-name"],
      req.headers["content-type"],
      req.body,
    );
    next();
  } catch (error) {
    next(error);
  }
};

const VERIFICATION_BADGE_FIELDS = ["status"] as const;

export type VerificationBadgeInput = {
  status: "Granted" | "NotGranted";
};

export function parseVerificationBadgeInput(value: unknown): VerificationBadgeInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, VERIFICATION_BADGE_FIELDS);

  if (
    input.status !== "Granted" &&
    input.status !== "NotGranted"
  ) {
    throw validationError(
      "Select Granted or NotGranted.",
      "status",
    );
  }

  return { status: input.status as "Granted" | "NotGranted" };
}

export const validateVerificationBadgeInput: RequestHandler = (req, res, next) => {
  try {
    res.locals.validatedBody = parseVerificationBadgeInput(req.body);
    next();
  } catch (error) {
    next(error);
  }
};
