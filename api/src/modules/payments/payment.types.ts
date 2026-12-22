import type { ObjectId } from "mongodb";

export type PaymentAttemptStatus =
  | "created"
  | "checkout_session_created"
  | "succeeded"
  | "expired"
  | "failed"
  | "uncertain";

export const PAYMENT_ATTEMPT_STATUSES: readonly PaymentAttemptStatus[] = [
  "created",
  "checkout_session_created",
  "succeeded",
  "expired",
  "failed",
  "uncertain",
];

export type PaymentReconciliationState =
  | "not_required"
  | "pending"
  | "verified"
  | "manual_review";

export type PaymentAttemptRecord = {
  _id: ObjectId;
  appointmentId: ObjectId;
  slotId: ObjectId;
  reservationId: string;
  patientId: ObjectId;
  doctorId: ObjectId;
  amountMinor: number;
  currency: "BDT";
  status: PaymentAttemptStatus;
  reconciliationState: PaymentReconciliationState;
  // Set before any Stripe Checkout Session create call. Used to detect uncertain
  // create outcomes when no Stripe session ID was persisted.
  sessionCreationStartedAt: Date | null;
  stripeSessionId: string | null;
  stripePaymentIntentId: string | null;
  stripeCheckoutUrl: string | null;
  stripeExpiresAt: Date | null;
  holdExpiresAt: Date;
  stripePaymentStatus: string | null;
  stripeSessionStatus: string | null;
  lastStripeEventId: string | null;
  lastStripeEventType: string | null;
  lastReconciledAt: Date | null;
  failureReason: string | null;
  manualReviewReason: string | null;
  demo?: boolean;
  createdAt: Date;
  updatedAt: Date;
  paidAt: Date | null;
  expiredAt: Date | null;
};

export type PaymentAttemptView = {
  id: string;
  appointmentId: string;
  slotId: string;
  reservationId: string;
  amountMinor: number;
  currency: "BDT";
  status: PaymentAttemptStatus;
  reconciliationState: PaymentReconciliationState;
  stripeSessionId: string | null;
  checkoutUrl: string | null;
  stripeExpiresAt: string | null;
  holdExpiresAt: string;
  failureReason: string | null;
  manualReviewReason: string | null;
  createdAt: string;
  updatedAt: string;
  paidAt: string | null;
  expiredAt: string | null;
};

export type CheckoutStartResult = {
  appointmentId: string;
  paymentAttemptId: string;
  checkoutUrl: string;
  reusedExistingSession: boolean;
  expiresAt: string;
};

export type PaymentStatusView = {
  appointment: {
    id: string;
    status: "Pending" | "Confirmed" | "In-Progress" | "Completed" | "Cancelled";
    paymentStatus: "Paid" | "Unpaid";
    holdExpiresAt: string;
    doctorName: string;
    doctorProfessionalName: string;
    date: string;
    startTime: string;
    endTime: string;
    feeMinor: number;
    currency: "BDT";
  };
  payment: PaymentAttemptView | null;
  message: string;
};

export type PaymentHistoryItem = {
  payment: PaymentAttemptView;
  appointment: {
    id: string;
    status: "Pending" | "Confirmed" | "In-Progress" | "Completed" | "Cancelled";
    paymentStatus: "Paid" | "Unpaid";
    doctorProfessionalName: string;
    specialtyOrDepartment: string;
    date: string;
    startTime: string;
    endTime: string;
    mode: "In-Person" | "Online";
    feeMinor: number;
    currency: "BDT";
  } | null;
};
