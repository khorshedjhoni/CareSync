export type ConsultationNote = {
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

export type PrescriptionItem = {
  medicine: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string | null;
};

export type Prescription = {
  id: string;
  appointmentId: string;
  doctorId: string;
  patientId: string;
  items: PrescriptionItem[];
  additionalNotes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Review = {
  id: string;
  appointmentId: string;
  patientId: string;
  doctorId: string;
  patientName?: string;
  rating: number;
  comment: string | null;
  createdAt: string;
};
