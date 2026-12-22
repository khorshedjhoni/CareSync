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

export type DoctorApplicationInput = DoctorApplication["details"];

export type VerificationBadge = {
  status: "NotGranted" | "Granted";
  grantedAt: string | null;
  revokedAt: string | null;
};

export const DOCTOR_APPLICATION_STATUSES: readonly DoctorApplicationStatus[] = [
  "Pending",
  "Approved",
  "Rejected",
];

export const CONSULTATION_MODES: readonly ConsultationMode[] = [
  "In-Person",
  "Online",
];
