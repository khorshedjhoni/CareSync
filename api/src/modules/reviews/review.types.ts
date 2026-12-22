import type { ObjectId } from "mongodb";

export type ReviewRecord = {
  _id: ObjectId;
  appointmentId: ObjectId;
  patientId: ObjectId;
  doctorId: ObjectId;
  rating: number;
  comment: string | null;
  demo?: boolean;
  createdAt: Date;
};

export type ReviewView = {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  patientName?: string;
  rating: number;
  comment: string | null;
  createdAt: string;
};
