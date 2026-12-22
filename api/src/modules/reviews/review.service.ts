import { ObjectId } from "mongodb";

import { AppError } from "../../lib/http-error.js";
import { getErrorCode } from "../../lib/mongo-errors.js";
import type { AuthenticatedUser } from "../users/user.types.js";
import * as appointmentRepository from "../appointments/appointment.repository.js";
import * as reviewRepository from "./review.repository.js";
import type { ReviewRecord, ReviewView } from "./review.types.js";
import type { ReviewCreateInput } from "./review.validation.js";

function toReviewView(record: ReviewRecord, patientName?: string): ReviewView {
  return {
    id: record._id.toHexString(),
    appointmentId: record.appointmentId.toHexString(),
    patientId: record.patientId.toHexString(),
    doctorId: record.doctorId.toHexString(),
    ...(patientName ? { patientName } : {}),
    rating: record.rating,
    comment: record.comment,
    createdAt: record.createdAt.toISOString(),
  };
}

export async function getAppointmentReviewForViewer(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
): Promise<ReviewView | null> {
  const appointment = await appointmentRepository.findAppointmentById(appointmentId);
  if (!appointment) {
    throw new AppError(404, "NOT_FOUND", "This appointment does not exist.");
  }

  const isPatientOwner = viewer.role === "PATIENT" && appointment.patientId.equals(viewer.id);
  const isDoctorOwner = viewer.role === "DOCTOR" && appointment.doctorId.equals(viewer.id);
  if (!isPatientOwner && !isDoctorOwner) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to access this review.");
  }

  const review = await reviewRepository.findReviewByAppointmentId(appointmentId);
  return review ? toReviewView(review, appointment.patientName) : null;
}

export async function createAppointmentReview(
  viewer: AuthenticatedUser,
  appointmentId: ObjectId,
  input: ReviewCreateInput,
): Promise<ReviewView> {
  if (viewer.role !== "PATIENT") {
    throw new AppError(403, "FORBIDDEN", "Only patient accounts can submit reviews.");
  }

  const appointment = await appointmentRepository.findAppointmentById(appointmentId);
  if (!appointment) {
    throw new AppError(404, "NOT_FOUND", "This appointment does not exist.");
  }
  if (!appointment.patientId.equals(viewer.id)) {
    throw new AppError(403, "FORBIDDEN", "You do not have permission to review this appointment.");
  }
  if (appointment.status !== "Completed") {
    throw new AppError(409, "REVIEW_NOT_ALLOWED", "You can review only completed appointments.");
  }

  const existing = await reviewRepository.findReviewByAppointmentId(appointmentId);
  if (existing) {
    throw new AppError(409, "REVIEW_ALREADY_EXISTS", "A review has already been submitted for this appointment.");
  }

  try {
    const record = await reviewRepository.createReview({
      appointmentId: appointment._id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      rating: input.rating,
      comment: input.comment,
      createdAt: new Date(),
    });
    return toReviewView(record, appointment.patientName);
  } catch (error) {
    if (getErrorCode(error) === 11000) {
      throw new AppError(409, "REVIEW_ALREADY_EXISTS", "A review has already been submitted for this appointment.");
    }
    throw error;
  }
}

export async function listDoctorFeedback(viewer: AuthenticatedUser): Promise<{ reviews: ReviewView[]; averageRating: number | null; totalReviews: number }> {
  if (viewer.role !== "DOCTOR") {
    throw new AppError(403, "FORBIDDEN", "Only doctor accounts can view feedback.");
  }

  const reviews = await reviewRepository.findReviewsByDoctorId(viewer.id);
  const appointmentIds = reviews.map((r) => r.appointmentId);
  const appointments = await Promise.all(appointmentIds.map((id) => appointmentRepository.findAppointmentById(id)));
  const patientNameByAppointment = new Map<string, string>();
  for (const appointment of appointments) {
    if (appointment) {
      patientNameByAppointment.set(appointment._id.toHexString(), appointment.patientName);
    }
  }

  const views = reviews.map((review) =>
    toReviewView(review, patientNameByAppointment.get(review.appointmentId.toHexString())),
  );
  const totalReviews = views.length;
  const averageRating = totalReviews === 0 ? null : Number((views.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(2));

  return { reviews: views, averageRating, totalReviews };
}
