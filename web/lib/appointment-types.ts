import type { ConsultationMode } from "@/lib/doctor-verification-types";

export type AppointmentStatus =
  | "Pending"
  | "Confirmed"
  | "In-Progress"
  | "Completed"
  | "Cancelled";

export type PaymentStatus = "Paid" | "Unpaid";

export type AppointmentAttendance = "Pending" | "Present" | "Absent";

export type AppointmentDoctorSummary = {
  id: string;
  name: string;
  professionalName: string;
  specialtyOrDepartment: string;
  clinicAffiliation: string | null;
  city: string | null;
};

export type Appointment = {
  id: string;
  patientId: string;
  doctorId: string;
  slotId: string;
  reservationId: string;
  patientName: string;
  doctor: AppointmentDoctorSummary;
  date: string;
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  mode: ConsultationMode;
  clinicAffiliation: string | null;
  feeMinor: number;
  currency: "BDT";
  symptomNote: string;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  holdExpiresAt: string;
  attendance: AppointmentAttendance;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
};

export type AppointmentCreateInput = {
  slotId: string;
  symptomNote: string;
};

export const SYMPTOM_NOTE_MIN_LENGTH = 10;
export const SYMPTOM_NOTE_MAX_LENGTH = 2000;
export const APPOINTMENT_HOLD_MINUTES = 31;

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  Pending: "Pending",
  Confirmed: "Confirmed",
  "In-Progress": "In progress",
  Completed: "Completed",
  Cancelled: "Cancelled",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  Paid: "Paid",
  Unpaid: "Unpaid",
};
