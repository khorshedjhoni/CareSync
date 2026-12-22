import type { ObjectId } from "mongodb";

export type ConsultationNoteRecord = {
  _id: ObjectId;
  appointmentId: ObjectId;
  doctorId: ObjectId;
  patientId: ObjectId;
  diagnosisSummary: string;
  observations: string;
  advice: string;
  followUp: string | null;
  demo?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type PrescriptionItem = {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string | null;
};

export type PrescriptionRecord = {
  _id: ObjectId;
  appointmentId: ObjectId;
  doctorId: ObjectId;
  patientId: ObjectId;
  items: PrescriptionItem[];
  additionalNotes: string | null;
  demo?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type ConsultationNoteView = {
  id: string;
  appointmentId: string;
  doctorId: string;
  patientId: string;
  diagnosisSummary: string;
  observations: string;
  advice: string;
  followUp: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PrescriptionView = {
  id: string;
  appointmentId: string;
  doctorId: string;
  patientId: string;
  items: PrescriptionItem[];
  additionalNotes: string | null;
  createdAt: string;
  updatedAt: string;
};
