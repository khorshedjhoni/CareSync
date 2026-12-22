import type { ObjectId } from "mongodb";

import type { ConsultationMode } from "../doctor-verification/doctor-verification.types.js";

export type SlotStatus = "available" | "held" | "booked";

export const SLOT_STATUSES: readonly SlotStatus[] = [
  "available",
  "held",
  "booked",
];

export type SlotRecord = {
  _id: ObjectId;
  doctorId: ObjectId;
  date: string;
  startTime: string;
  endTime: string;
  startAt: Date;
  endAt: Date;
  feeMinor: number;
  currency: "BDT";
  mode: ConsultationMode;
  status: SlotStatus;
  reservationId: string | null;
  appointmentId: ObjectId | null;
  holdExpiresAt: Date | null;
  demo?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicSlotView = {
  id: string;
  doctorId: string;
  doctorName: string;
  date: string;
  startTime: string;
  endTime: string;
  startAt: string;
  endAt: string;
  feeMinor: number;
  currency: "BDT";
  mode: ConsultationMode;
  status: SlotStatus;
  clinicAffiliation: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SlotView = PublicSlotView & {
  holdExpiresAt: string | null;
};

export type PublicDoctorAvailability = {
  doctor: {
    id: string;
    name: string;
    professionalName: string;
    specialtyOrDepartment: string;
    clinicAffiliation: string | null;
    city: string | null;
    modes: ConsultationMode[];
    badgeStatus: "Granted" | "NotGranted";
    demo?: boolean;
  };
  slots: PublicSlotView[];
};
