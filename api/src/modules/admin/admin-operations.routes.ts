import { Router } from "express";

import { requireAuth, requireRole } from "../../middleware/auth.js";
import { AppError } from "../../lib/http-error.js";
import { listAppointmentsForAdmin } from "../appointments/appointment.repository.js";
import { listPaymentAttemptsForAdmin } from "../payments/payment.repository.js";

function parsePagination(query: Record<string, unknown>): { page: number; limit: number; skip: number } {
  const rawPage = query.page;
  const rawLimit = query.limit;
  const page = rawPage === undefined ? 1 : Number(rawPage);
  const limit = rawLimit === undefined ? 20 : Number(rawLimit);
  if (!Number.isInteger(page) || page < 1) {
    throw new AppError(400, "INVALID_QUERY", "page must be an integer >= 1.");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, "INVALID_QUERY", "limit must be an integer between 1 and 100.");
  }
  return { page, limit, skip: (page - 1) * limit };
}

export const adminOperationsRouter: Router = Router();

adminOperationsRouter.get("/appointments", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
  const { items, total } = await listAppointmentsForAdmin({ skip, limit });
  res.status(200).json({
    appointments: items.map((a) => ({
      id: a._id.toHexString(),
      patientId: a.patientId.toHexString(),
      doctorId: a.doctorId.toHexString(),
      slotId: a.slotId.toHexString(),
      patientName: a.patientName,
      doctorProfessionalName: a.doctorProfessionalName,
      doctorSpecialtyOrDepartment: a.doctorSpecialtyOrDepartment,
      date: a.date,
      startTime: a.startTime,
      endTime: a.endTime,
      mode: a.mode,
      clinicAffiliation: a.clinicAffiliation,
      feeMinor: a.feeMinor,
      currency: a.currency,
      status: a.status,
      paymentStatus: a.paymentStatus,
      attendance: a.attendance,
      holdExpiresAt: a.holdExpiresAt.toISOString(),
      createdAt: a.createdAt.toISOString(),
      updatedAt: a.updatedAt.toISOString(),
      confirmedAt: a.confirmedAt ? a.confirmedAt.toISOString() : null,
      completedAt: a.completedAt ? a.completedAt.toISOString() : null,
      cancelledAt: a.cancelledAt ? a.cancelledAt.toISOString() : null,
      cancellationReason: a.cancellationReason,
      // symptomNote intentionally omitted for admin privacy.
    })),
    pagination: { page, limit, total },
  });
});

adminOperationsRouter.get("/payments", requireAuth, requireRole("ADMIN"), async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>);
  const { items, total } = await listPaymentAttemptsForAdmin({ skip, limit });
  res.status(200).json({
    payments: items.map((p) => ({
      id: p._id.toHexString(),
      appointmentId: p.appointmentId.toHexString(),
      patientId: p.patientId.toHexString(),
      doctorId: p.doctorId.toHexString(),
      amountMinor: p.amountMinor,
      currency: p.currency,
      status: p.status,
      reconciliationState: p.reconciliationState,
      stripeSessionId: p.stripeSessionId,
      stripePaymentIntentId: p.stripePaymentIntentId,
      stripePaymentStatus: p.stripePaymentStatus,
      stripeSessionStatus: p.stripeSessionStatus,
      failureReason: p.failureReason,
      manualReviewReason: p.manualReviewReason,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      paidAt: p.paidAt ? p.paidAt.toISOString() : null,
      expiredAt: p.expiredAt ? p.expiredAt.toISOString() : null,
    })),
    pagination: { page, limit, total },
  });
});
