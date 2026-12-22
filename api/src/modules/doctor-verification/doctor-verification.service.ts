import { ObjectId } from "mongodb";

import { AppError } from "../../lib/http-error.js";
import { recordAudit } from "../audit/audit.js";
import {
  findUserById,
  updateUserById,
} from "../users/users.repository.js";
import type {
  DoctorApplication,
  DoctorApplicationInput,
  VerificationBadge,
} from "./doctor-verification.types.js";
import * as doctorVerificationRepository from "./doctor-verification.repository.js";

function toInternalError(message: string): AppError {
  return new AppError(500, "INTERNAL_ERROR", message);
}

export async function getMyApplication(
  userId: ObjectId,
): Promise<DoctorApplication | null> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  return user.doctorApplication ?? null;
}

export async function saveMyApplication(
  userId: ObjectId,
  input: DoctorApplicationInput,
): Promise<DoctorApplication> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  const existing = user.doctorApplication ?? null;
  if (existing && existing.status === "Approved") {
    throw new AppError(
      409,
      "CONFLICT",
      "Approved applications are locked.",
    );
  }

  const application: DoctorApplication = existing
    ? {
        ...existing,
        revision: existing.revision + 1,
        details: input,
      }
    : {
        applicationId: userId.toHexString(),
        status: "Pending",
        revision: 0,
        submittedRevision: 0,
        details: input,
        submittedAt: null,
        reviewedAt: null,
        rejectionFeedback: null,
        statusHistory: [],
      };

  const updated = await doctorVerificationRepository.saveDoctorApplicationForDoctor(
    userId,
    existing ? existing.revision : null,
    application,
  );
  if (!updated || !updated.doctorApplication) {
    throw new AppError(
      409,
      "CONFLICT",
      "Your application changed in another session. Refresh and try again.",
    );
  }

  return updated.doctorApplication;
}

export async function submitMyApplication(
  userId: ObjectId,
): Promise<DoctorApplication> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  const existing = user.doctorApplication ?? null;
  if (!existing) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Save the application details before submitting.",
    );
  }

  if (existing.status === "Approved") {
    throw new AppError(409, "CONFLICT", "This application is already approved.");
  }

  const now = new Date();
  const revision = existing.revision + 1;
  const updated: DoctorApplication = {
    ...existing,
    revision,
    submittedRevision: revision,
    status: "Pending",
    submittedAt: now.toISOString(),
    statusHistory: [
      ...existing.statusHistory,
      { status: "Pending", at: now.toISOString() },
    ],
  };

  const saved = await doctorVerificationRepository.saveDoctorApplicationForDoctor(
    userId,
    existing.revision,
    updated,
  );
  if (!saved || !saved.doctorApplication) {
    throw new AppError(
      409,
      "CONFLICT",
      "Your application changed in another session. Refresh and try again.",
    );
  }

  await recordAudit({
    actor: userId.toHexString(),
    action: "doctor_application.submit",
    targetType: "doctorApplication",
    targetId: updated.applicationId,
    metadata: { revision: updated.revision },
  });

  return saved.doctorApplication;
}

export async function getApplicationByUserId(
  userId: ObjectId,
): Promise<DoctorApplication | null> {
  const user = await findUserById(userId);
  return user?.doctorApplication ?? null;
}

export type SubmittedApplicationSummary = {
  userId: ObjectId;
  name: string;
  email: string;
  application: DoctorApplication;
  badge: VerificationBadge;
};

export const EMPTY_VERIFICATION_BADGE: VerificationBadge = {
  status: "NotGranted",
  grantedAt: null,
  revokedAt: null,
};

export async function listSubmittedApplications(): Promise<
  SubmittedApplicationSummary[]
> {
  const users = await doctorVerificationRepository.findSubmittedApplications();
  return users.flatMap((user) => {
    if (!user.doctorApplication) {
      return [];
    }

    return [
      {
        userId: user._id,
        name: user.name,
        email: user.email,
        application: user.doctorApplication,
        badge: user.verificationBadge ?? { ...EMPTY_VERIFICATION_BADGE },
      },
    ];
  });
}

export async function getApplicationByApplicationId(
  applicationId: string,
): Promise<DoctorApplication | null> {
  const user = await doctorVerificationRepository.findUserByApplicationId(
    applicationId,
  );
  return user?.doctorApplication ?? null;
}

function ensurePendingForReview(
  existing: DoctorApplication,
): void {
  if (existing.status !== "Pending" || existing.submittedAt === null) {
    throw new AppError(
      409,
      "CONFLICT",
      "Only submitted pending applications can be reviewed.",
    );
  }

  if (existing.revision !== existing.submittedRevision) {
    throw new AppError(
      409,
      "CONFLICT",
      "This application has been modified since submission. Refresh the latest version and submit again.",
    );
  }
}

export async function approveApplication(
  userId: ObjectId,
  actorId: ObjectId,
): Promise<DoctorApplication> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  const existing = user.doctorApplication ?? null;
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "This doctor has no application.");
  }

  ensurePendingForReview(existing);

  const now = new Date();
  const updated: DoctorApplication = {
    ...existing,
    status: "Approved",
    reviewedAt: now.toISOString(),
    statusHistory: [
      ...existing.statusHistory,
      { status: "Approved", at: now.toISOString() },
    ],
  };

  const saved = await doctorVerificationRepository.saveDoctorApplicationForReview(
    userId,
    existing.revision,
    updated,
  );
  if (!saved || !saved.doctorApplication) {
    throw new AppError(
      409,
      "CONFLICT",
      "This application has been modified since submission. Refresh the latest version and submit again.",
    );
  }

  await recordAudit({
    actor: actorId.toHexString(),
    action: "doctor_application.approve",
    targetType: "doctorApplication",
    targetId: updated.applicationId,
    metadata: { revision: updated.revision },
  });

  return saved.doctorApplication;
}

export async function rejectApplication(
  userId: ObjectId,
  feedback: string,
  actorId: ObjectId,
): Promise<DoctorApplication> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  const existing = user.doctorApplication ?? null;
  if (!existing) {
    throw new AppError(404, "NOT_FOUND", "This doctor has no application.");
  }

  ensurePendingForReview(existing);

  const now = new Date();
  const updated: DoctorApplication = {
    ...existing,
    status: "Rejected",
    reviewedAt: now.toISOString(),
    rejectionFeedback: feedback,
    statusHistory: [
      ...existing.statusHistory,
      {
        status: "Rejected",
        at: now.toISOString(),
        note: feedback,
      },
    ],
  };

  const saved = await doctorVerificationRepository.saveDoctorApplicationForReview(
    userId,
    existing.revision,
    updated,
  );
  if (!saved || !saved.doctorApplication) {
    throw new AppError(
      409,
      "CONFLICT",
      "This application has been modified since submission. Refresh the latest version and submit again.",
    );
  }

  await recordAudit({
    actor: actorId.toHexString(),
    action: "doctor_application.reject",
    targetType: "doctorApplication",
    targetId: updated.applicationId,
    metadata: { feedback, revision: updated.revision },
  });

  return saved.doctorApplication;
}

export async function setVerificationBadge(
  userId: ObjectId,
  status: "Granted" | "NotGranted",
  actorId: ObjectId,
): Promise<VerificationBadge> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(404, "NOT_FOUND", "This user does not exist.");
  }

  if (user.role !== "DOCTOR") {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Verification badges can only be assigned to doctor accounts.",
    );
  }

  const existing: VerificationBadge = user.verificationBadge ?? {
    status: "NotGranted",
    grantedAt: null,
    revokedAt: null,
  };

  const now = new Date();
  const updated: VerificationBadge =
    status === "Granted"
      ? {
          ...existing,
          status: "Granted",
          grantedAt: now.toISOString(),
          revokedAt: null,
        }
      : { ...existing, status: "NotGranted", revokedAt: now.toISOString() };

  const saved = await updateUserById(userId, {
    verificationBadge: updated,
    updatedAt: new Date(),
  });
  if (!saved || !saved.verificationBadge) {
    throw toInternalError("Failed to update the verification badge.");
  }

  await recordAudit({
    actor: actorId.toHexString(),
    action:
      status === "Granted"
        ? "verification_badge.grant"
        : "verification_badge.revoke",
    targetType: "user",
    targetId: userId.toHexString(),
    metadata: { status },
  });

  return saved.verificationBadge;
}
