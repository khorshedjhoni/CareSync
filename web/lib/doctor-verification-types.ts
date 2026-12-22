export type DoctorApplicationStatus = "Pending" | "Approved" | "Rejected";
export type ConsultationMode = "In-Person" | "Online";

export type DoctorApplicationDetails = {
  professionalName: string;
  specialtyOrDepartment: string;
  medicalLicense: string;
  qualifications: string[];
  experience: string;
  clinicAffiliation: string | null;
  city: string | null;
  modes: ConsultationMode[];
};

export type DoctorApplicationEvent = {
  status: DoctorApplicationStatus;
  at: string;
  note?: string;
};

export type DoctorApplication = {
  applicationId: string;
  status: DoctorApplicationStatus;
  revision: number;
  submittedRevision: number;
  details: DoctorApplicationDetails;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectionFeedback: string | null;
  statusHistory: DoctorApplicationEvent[];
};

export type VerificationBadge = {
  status: "NotGranted" | "Granted";
  grantedAt: string | null;
  revokedAt: string | null;
};

export type LicenseDocument = {
  _id: string;
  gridFileId: string;
  ownerId: string;
  documentType: string;
  applicationId: string;
  name: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
};

export type SubmittedApplicationSummary = {
  userId: string;
  name: string;
  email: string;
  application: DoctorApplication;
  badge: VerificationBadge;
};

export const APPLICATION_STATUS_LABELS: Record<DoctorApplicationStatus, string> = {
  Pending: "Pending review",
  Approved: "Approved",
  Rejected: "Rejected",
};

export function getDoctorApplicationStatusTone(
  status: DoctorApplicationStatus,
): string {
  if (status === "Approved") {
    return "bg-primary/10 text-primary";
  }
  if (status === "Rejected") {
    return "bg-destructive/10 text-destructive";
  }
  return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
}

export function isApplicationEditable(application: DoctorApplication | null): boolean {
  return application === null || application.status !== "Approved";
}

export function isApplicationAwaitingReview(
  application: DoctorApplication | null,
): boolean {
  return Boolean(
    application &&
      application.status === "Pending" &&
      application.submittedAt !== null &&
      application.revision === application.submittedRevision,
  );
}

export function isApplicationStale(application: DoctorApplication | null): boolean {
  return Boolean(
    application &&
      application.status === "Pending" &&
      application.submittedAt !== null &&
      application.revision !== application.submittedRevision,
  );
}

const dhakaDateTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Dhaka",
});

export function formatVerificationDateTime(value: string | null): string {
  if (!value) {
    return "Not yet";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Not yet";
  }

  return `${dhakaDateTimeFormatter.format(date)} (Dhaka)`;
}

export function formatDocumentSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
