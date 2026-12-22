import { ObjectId } from "mongodb";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

import { AppError } from "../../lib/http-error.js";
import type { AuthenticatedUser } from "../users/user.types.js";
import * as appointmentRepository from "../appointments/appointment.repository.js";
import type { AppointmentRecord } from "../appointments/appointment.types.js";
import * as clinicalRepository from "./clinical.repository.js";
import type {
  ConsultationNoteRecord,
  ConsultationNoteView,
  PrescriptionRecord,
  PrescriptionView,
} from "./clinical.types.js";
import type { ConsultationNoteInput, PrescriptionInput } from "./clinical.validation.js";

function toNoteView(record: ConsultationNoteRecord): ConsultationNoteView {
  return {
    id: record._id.toHexString(),
    appointmentId: record.appointmentId.toHexString(),
    doctorId: record.doctorId.toHexString(),
    patientId: record.patientId.toHexString(),
    diagnosisSummary: record.diagnosisSummary,
    observations: record.observations,
    advice: record.advice,
    followUp: record.followUp,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

function toPrescriptionView(record: PrescriptionRecord): PrescriptionView {
  return {
    id: record._id.toHexString(),
    appointmentId: record.appointmentId.toHexString(),
    doctorId: record.doctorId.toHexString(),
    patientId: record.patientId.toHexString(),
    items: record.items,
    additionalNotes: record.additionalNotes,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

async function getAppointmentOrThrow(appointmentId: ObjectId): Promise<AppointmentRecord> {
  const appointment = await appointmentRepository.findAppointmentById(appointmentId);
  if (!appointment) {
    throw new AppError(404, "NOT_FOUND", "This appointment does not exist.");
  }
  return appointment;
}

function assertDoctorOwner(viewer: AuthenticatedUser, appointment: AppointmentRecord): void {
  if (viewer.role !== "DOCTOR" || !appointment.doctorId.equals(viewer.id)) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to manage this clinical record.");
  }
}

function assertDoctorCanWrite(appointment: AppointmentRecord): void {
  if (appointment.status !== "In-Progress" && appointment.status !== "Completed") {
    throw new AppError(
      409,
      "INVALID_APPOINTMENT_STATE",
      "Clinical records can only be saved for in-progress or completed appointments.",
    );
  }
}

function assertCanReadRecord(viewer: AuthenticatedUser, appointment: AppointmentRecord): void {
  const isDoctorOwner = viewer.role === "DOCTOR" && appointment.doctorId.equals(viewer.id);
  const isPatientOwner = viewer.role === "PATIENT" && appointment.patientId.equals(viewer.id);

  if (isDoctorOwner) {
    if (appointment.status !== "In-Progress" && appointment.status !== "Completed") {
      throw new AppError(
        409,
        "INVALID_APPOINTMENT_STATE",
        "Clinical records are available only for in-progress or completed appointments.",
      );
    }
    return;
  }

  if (isPatientOwner) {
    if (appointment.status !== "Completed") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Clinical records are available only after the appointment is completed.",
      );
    }
    return;
  }

  throw new AppError(403, "FORBIDDEN", "You do not have permission to access this clinical record.");
}

export async function getConsultationNoteForViewer(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<ConsultationNoteView | null> {
  const appointment = await getAppointmentOrThrow(appointmentId);
  assertCanReadRecord(viewer, appointment);
  const record = await clinicalRepository.findConsultationNoteByAppointmentId(appointmentId);
  return record ? toNoteView(record) : null;
}

export async function upsertConsultationNoteForDoctor(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
  input: ConsultationNoteInput,
): Promise<ConsultationNoteView> {
  const appointment = await getAppointmentOrThrow(appointmentId);
  assertDoctorOwner(viewer, appointment);
  assertDoctorCanWrite(appointment);
  const record = await clinicalRepository.upsertConsultationNote(
    appointmentId,
    appointment.doctorId,
    appointment.patientId,
    input,
    new Date(),
  );
  return toNoteView(record);
}

export async function getPrescriptionForViewer(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<PrescriptionView | null> {
  const appointment = await getAppointmentOrThrow(appointmentId);
  assertCanReadRecord(viewer, appointment);
  const record = await clinicalRepository.findPrescriptionByAppointmentId(appointmentId);
  return record ? toPrescriptionView(record) : null;
}

export async function upsertPrescriptionForDoctor(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
  input: PrescriptionInput,
): Promise<PrescriptionView> {
  const appointment = await getAppointmentOrThrow(appointmentId);
  assertDoctorOwner(viewer, appointment);
  assertDoctorCanWrite(appointment);
  const record = await clinicalRepository.upsertPrescription(
    appointmentId,
    appointment.doctorId,
    appointment.patientId,
    input,
    new Date(),
  );
  return toPrescriptionView(record);
}

type PdfCtx = {
  pdf: PDFDocument;
  page: import("pdf-lib").PDFPage;
  font: import("pdf-lib").PDFFont;
  bold: import("pdf-lib").PDFFont;
  y: number;
};

function drawWrappedText(
  ctx: PdfCtx,
  text: string,
  options: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; x?: number; maxWidth?: number; lineHeight?: number },
): void {
  const size = options.size ?? 11;
  const font = options.bold ? ctx.bold : ctx.font;
  const x = options.x ?? 56;
  const maxWidth = options.maxWidth ?? 483;
  const lineHeight = options.lineHeight ?? 14;
  const color = options.color ?? rgb(0.12, 0.16, 0.2);
  const words = text.split(/\s+/).filter(Boolean);
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    const width = font.widthOfTextAtSize(candidate, size);
    if (width > maxWidth && line) {
      if (ctx.y < 72) {
        ctx.page = ctx.pdf.addPage([595.28, 841.89]);
        ctx.y = 785;
      }
      ctx.page.drawText(line, { x, y: ctx.y, size, font, color });
      ctx.y -= lineHeight;
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) {
    if (ctx.y < 72) {
      ctx.page = ctx.pdf.addPage([595.28, 841.89]);
      ctx.y = 785;
    }
    ctx.page.drawText(line, { x, y: ctx.y, size, font, color });
    ctx.y -= lineHeight;
  }
}

async function createPdfBase(title: string): Promise<PdfCtx> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let y = 785;
  page.drawText(title, { x: 56, y, size: 20, font: bold, color: rgb(0.12, 0.16, 0.2) });
  y -= 28;
  return { pdf, page, font, bold, y };
}

function drawLabelValue(ctx: PdfCtx, label: string, value: string): void {
  if (ctx.y < 90) {
    ctx.page = ctx.pdf.addPage([595.28, 841.89]);
    ctx.y = 785;
  }
  ctx.page.drawText(label, { x: 56, y: ctx.y, size: 10, font: ctx.bold, color: rgb(0.28, 0.33, 0.38) });
  ctx.y -= 14;
  drawWrappedText(ctx, value, { size: 11 });
  ctx.y -= 8;
}

export async function getConsultationNotePdf(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<{ filename: string; bytes: Uint8Array }> {
  const appointment = await getAppointmentOrThrow(appointmentId);
  assertCanReadRecord(viewer, appointment);
  const note = await clinicalRepository.findConsultationNoteByAppointmentId(appointmentId);
  if (!note) {
    throw new AppError(404, "NOT_FOUND", "No consultation note was found for this appointment.");
  }

  const ctx = await createPdfBase("CareSync Consultation Note");
  drawWrappedText(ctx, "Authorized clinical document. For follow-up care, consult your doctor.", {
    size: 9,
    color: rgb(0.4, 0.44, 0.48),
  });
  ctx.y -= 10;
  drawLabelValue(ctx, "Doctor", `${appointment.doctorProfessionalName} (${appointment.doctorSpecialtyOrDepartment})`);
  drawLabelValue(ctx, "Patient", appointment.patientName);
  drawLabelValue(ctx, "Appointment", `${appointment.date} ${appointment.startTime}-${appointment.endTime} (${appointment.mode})`);
  drawLabelValue(ctx, "Diagnosis summary", note.diagnosisSummary);
  drawLabelValue(ctx, "Observations", note.observations);
  drawLabelValue(ctx, "Advice", note.advice);
  drawLabelValue(ctx, "Follow-up", note.followUp ?? "No follow-up note recorded.");
  drawLabelValue(ctx, "Last updated", note.updatedAt.toISOString());

  const bytes = await ctx.pdf.save();
  return { filename: `caresync-consultation-note-${appointment._id.toHexString()}.pdf`, bytes };
}

export async function getPrescriptionPdf(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<{ filename: string; bytes: Uint8Array }> {
  const appointment = await getAppointmentOrThrow(appointmentId);
  assertCanReadRecord(viewer, appointment);
  const prescription = await clinicalRepository.findPrescriptionByAppointmentId(appointmentId);
  if (!prescription) {
    throw new AppError(404, "NOT_FOUND", "No prescription was found for this appointment.");
  }

  const ctx = await createPdfBase("CareSync Prescription");
  drawWrappedText(ctx, "Authorized clinical document. Follow the prescribing doctor's instructions.", {
    size: 9,
    color: rgb(0.4, 0.44, 0.48),
  });
  ctx.y -= 10;
  drawLabelValue(ctx, "Doctor", `${appointment.doctorProfessionalName} (${appointment.doctorSpecialtyOrDepartment})`);
  drawLabelValue(ctx, "Patient", appointment.patientName);
  drawLabelValue(ctx, "Appointment", `${appointment.date} ${appointment.startTime}-${appointment.endTime} (${appointment.mode})`);

  prescription.items.forEach((item, index) => {
    const details = `${item.medicine} - ${item.dosage}, ${item.frequency}, ${item.duration}${item.instructions ? `. Instructions: ${item.instructions}` : ""}`;
    drawLabelValue(ctx, `Medicine ${index + 1}`, details);
  });
  drawLabelValue(ctx, "Additional notes", prescription.additionalNotes ?? "No additional notes.");
  drawLabelValue(ctx, "Last updated", prescription.updatedAt.toISOString());

  const bytes = await ctx.pdf.save();
  return { filename: `caresync-prescription-${appointment._id.toHexString()}.pdf`, bytes };
}
