import type { ObjectId } from "mongodb";

import type { ConsultationMode } from "../doctor-verification/doctor-verification.types.js";

export type AppointmentStatus =
  | "Pending"
  | "Confirmed"
  | "In-Progress"
  | "Completed"
  | "Cancelled";

export const APPOINTMENT_STATUSES: readonly AppointmentStatus[] = [
  "Pending",
  "Confirmed",
  "In-Progress",
  "Completed",
  "Cancelled",
];

export type PaymentStatus = "Paid" | "Unpaid";

export const PAYMENT_STATUSES: readonly PaymentStatus[] = ["Paid", "Unpaid"];

export type AppointmentAttendance = "Pending" | "Present" | "Absent";

export const APPOINTMENT_ATTENDANCE_VALUES: readonly AppointmentAttendance[] = [
  "Pending",
  "Present",
  "Absent",
];

/**
 * A booked appointment snapshot. Fee, doctor identity, schedule, clinic, and
 * mode are copied from trusted server-side data at reservation time. The
 * browser never supplies these values.
 */
export type AppointmentRecord = {
  _id: ObjectId;
  patientId: ObjectId;
  doctorId: ObjectId;
  slotId: ObjectId;
  /**
   * Holds the slot id while this appointment is active. It is cleared when the
   * appointment is cancelled or its unpaid reservation expires. A partial
   * unique index on this field is the database backstop for one active
   * appointment per slot.
   */
  activeSlotId: ObjectId | null;
  reservationId: string;
  patientName: string;
  doctorName: string;
  doctorProfessionalName: string;
  doctorSpecialtyOrDepartment: string;
  doctorCity: string | null;
  date: string;
  startTime: string;
  endTime: string;
  startAt: Date;
  endAt: Date;
  mode: ConsultationMode;
  clinicAffiliation: string | null;
  feeMinor: number;
  currency: "BDT";
  symptomNote: string;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  holdExpiresAt: Date;
  attendance: AppointmentAttendance;
  demo?: boolean;
  createdAt: Date;
  updatedAt: Date;
  confirmedAt: Date | null;
  startedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
};

export type AppointmentDoctorSummary = {
  id: string;
  name: string;
  professionalName: string;
  specialtyOrDepartment: string;
  clinicAffiliation: string | null;
  city: string | null;
};

export type AppointmentView = {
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
