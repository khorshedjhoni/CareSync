"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarClock,
  Clock3,
  CreditCard,
  FileDown,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError, apiRequest, getApiErrorMessage } from "@/lib/api";
import type { Appointment } from "@/lib/appointment-types";
import { dashboardPathForRole } from "@/lib/auth-redirect";
import type { Review } from "@/lib/clinical-types";
import type { PaymentHistoryItem } from "@/lib/payment-types";
import {
  formatBdtFromMinor,
  formatSlotDateLabel,
  formatSlotDateTime,
  formatSlotTimeRange,
} from "@/lib/slot-types";

type LoadState = "loading" | "ready" | "error";

type AppointmentsResponse = { appointments: Appointment[] };
type PaymentsResponse = { payments: PaymentHistoryItem[] };
type CancelResponse = { appointment: Appointment };

function statusTone(status: Appointment["status"]): string {
  switch (status) {
    case "Confirmed":
      return "bg-primary/10 text-primary";
    case "Completed":
      return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    case "Cancelled":
      return "bg-muted text-muted-foreground";
    case "In-Progress":
      return "bg-sky-500/10 text-sky-700 dark:text-sky-300";
    default:
      return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  }
}

function paymentTone(status: "Paid" | "Unpaid"): string {
  return status === "Paid"
    ? "bg-primary/10 text-primary"
    : "bg-amber-500/15 text-amber-700 dark:text-amber-300";
}

export function PatientDashboard() {
  const { status, user } = useAuth();
  const router = useRouter();
  const [loadState, setLoadState] = useState<LoadState>("loading");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [payments, setPayments] = useState<PaymentHistoryItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [docBusy, setDocBusy] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<Appointment | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewSaving, setReviewSaving] = useState(false);
  const [existingReview, setExistingReview] = useState<Review | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?next=%2Fdashboard%2Fpatient");
      return;
    }

    if (status === "authenticated" && user && user.role !== "PATIENT") {
      router.replace(dashboardPathForRole(user.role));
    }
  }, [status, user, router]);

  async function load() {
    setLoadState("loading");
    setError(null);
    try {
      const [appointmentsRes, paymentsRes] = await Promise.all([
        apiRequest<AppointmentsResponse>("/api/appointments"),
        apiRequest<PaymentsResponse>("/api/payments"),
      ]);
      setAppointments(appointmentsRes.appointments);
      setPayments(paymentsRes.payments);
      setNow(Date.now());
      setLoadState("ready");
    } catch (e) {
      setError(getApiErrorMessage(e, "We couldn't load your dashboard."));
      setLoadState("error");
    }
  }

  useEffect(() => {
    if (status !== "authenticated" || user?.role !== "PATIENT") {
      return;
    }
    let cancelled = false;
    async function run() {
      setLoadState("loading");
      setError(null);
      try {
        const [appointmentsRes, paymentsRes] = await Promise.all([
          apiRequest<AppointmentsResponse>("/api/appointments"),
          apiRequest<PaymentsResponse>("/api/payments"),
        ]);
        if (cancelled) return;
        setAppointments(appointmentsRes.appointments);
        setPayments(paymentsRes.payments);
        setNow(Date.now());
        setLoadState("ready");
      } catch (e) {
        if (cancelled) return;
        setError(getApiErrorMessage(e, "We couldn't load your dashboard."));
        setLoadState("error");
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [status, user]);
  const upcoming = useMemo(
    () =>
      appointments.filter(
        (a) => a.status !== "Completed" && a.status !== "Cancelled" && new Date(a.startAt).getTime() >= now - 6 * 60 * 60 * 1000,
      ),
    [appointments, now],
  );
  const past = useMemo(
    () =>
      appointments.filter(
        (a) => a.status === "Completed" || a.status === "Cancelled" || new Date(a.startAt).getTime() < now - 6 * 60 * 60 * 1000,
      ),
    [appointments, now],
  );

  async function confirmCancel() {
    if (!cancelTarget) return;
    setCancellingId(cancelTarget.id);
    try {
      const result = await apiRequest<CancelResponse>(
        `/api/appointments/${encodeURIComponent(cancelTarget.id)}/cancel`,
        { method: "POST" },
      );
      setAppointments((prev) =>
        prev.map((a) => (a.id === result.appointment.id ? result.appointment : a)),
      );
      toast.success("Appointment cancelled.");
      setCancelTarget(null);
      void load();
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not cancel this appointment."));
    } finally {
      setCancellingId(null);
    }
  }

  async function downloadDocument(appointmentId: string, kind: "consultation-note" | "prescription") {
    setDocBusy(`${kind}:${appointmentId}`);
    try {
      const response = await fetch(`/api/appointments/${encodeURIComponent(appointmentId)}/${kind}/pdf`, {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/pdf" },
      });
      if (!response.ok) {
        const text = await response.text();
        let message = "Could not download the document.";
        try { const json = JSON.parse(text) as { error?: { message?: string } }; if (json.error?.message) message = json.error.message; } catch {}
        throw new ApiError(response.status, "DOWNLOAD_FAILED", message);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `caresync-${kind}-${appointmentId}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not download the document."));
    } finally {
      setDocBusy(null);
    }
  }

  async function openReview(appointment: Appointment) {
    setReviewTarget(appointment);
    setReviewLoading(true);
    setExistingReview(null);
    setRating(5);
    setComment("");
    try {
      const res = await apiRequest<{ review: Review | null }>(`/api/appointments/${encodeURIComponent(appointment.id)}/review`);
      setExistingReview(res.review);
      if (res.review) { setRating(res.review.rating); setComment(res.review.comment ?? ""); }
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not load review."));
    } finally {
      setReviewLoading(false);
    }
  }

  async function submitReview() {
    if (!reviewTarget) return;
    setReviewSaving(true);
    try {
      const res = await apiRequest<{ review: Review }>(`/api/appointments/${encodeURIComponent(reviewTarget.id)}/review`, {
        method: "POST",
        body: JSON.stringify({ rating, comment: comment.trim() || null }),
      });
      setExistingReview(res.review);
      toast.success("Review submitted.");
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not submit review."));
    } finally {
      setReviewSaving(false);
    }
  }

  async function downloadReceipt(paymentId: string) {
    setReceiptId(paymentId);
    try {
      const response = await fetch(`/api/payments/${encodeURIComponent(paymentId)}/receipt`, {
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/pdf" },
      });
      if (!response.ok) {
        const text = await response.text();
        let message = "Could not download the receipt.";
        try {
          const json = JSON.parse(text) as { error?: { message?: string } };
          if (json.error?.message) message = json.error.message;
        } catch {}
        throw new ApiError(response.status, "RECEIPT_ERROR", message);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `caresync-receipt-${paymentId}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not download the receipt."));
    } finally {
      setReceiptId(null);
    }
  }

  if (status === "loading" || (status === "authenticated" && user?.role === "PATIENT" && loadState === "loading")) {
    return (
      <div role="status" className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading your dashboard…
      </div>
    );
  }

  if (status === "unauthenticated") return null;

  if (user?.role !== "PATIENT") {
    return (
      <div role="status" className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Redirecting to your dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--foreground)_45%,transparent)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Patient dashboard</p>
            <h1 className="mt-2 font-heading text-3xl leading-tight tracking-[-0.025em] text-foreground sm:text-4xl">Your appointments and payments</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              View appointment details, manage pending bookings, and download verified payment receipts.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={() => void load()}>
            <RefreshCw aria-hidden="true" />
            Refresh
          </Button>
        </div>
        {error && (
          <div role="alert" className="mt-5 flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{error}</p>
          </div>
        )}
      </section>

      <section className="rounded-[2rem] border border-border bg-card p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <CalendarClock className="size-5 text-primary" aria-hidden="true" />
          <h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">Upcoming appointments</h2>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">Pending, confirmed, and in-progress appointments.</p>
        {upcoming.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            No upcoming appointments.
          </div>
        ) : (
          <div className="mt-6 grid gap-4">
            {upcoming.map((appointment) => (
              <article key={appointment.id} className="rounded-2xl border border-border bg-background/60 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-heading text-xl tracking-[-0.02em] text-foreground">{appointment.doctor.professionalName}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{appointment.doctor.specialtyOrDepartment}{appointment.doctor.city ? ` · ${appointment.doctor.city}` : ""}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone(appointment.status)}`}>{appointment.status}</span>
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${paymentTone(appointment.paymentStatus)}`}>{appointment.paymentStatus}</span>
                  </div>
                </div>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div><dt className="text-muted-foreground">Date</dt><dd className="mt-0.5 font-semibold text-foreground">{formatSlotDateLabel(appointment.date)}</dd></div>
                  <div><dt className="text-muted-foreground">Time</dt><dd className="mt-0.5 font-semibold text-foreground">{formatSlotTimeRange(appointment.startTime, appointment.endTime)}</dd></div>
                  <div><dt className="text-muted-foreground">Mode</dt><dd className="mt-0.5 font-semibold text-foreground">{appointment.mode}</dd></div>
                  <div><dt className="text-muted-foreground">Fee</dt><dd className="mt-0.5 font-semibold text-foreground">{formatBdtFromMinor(appointment.feeMinor)}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-muted-foreground">Clinic</dt><dd className="mt-0.5 font-medium text-foreground">{appointment.clinicAffiliation ?? "No clinic affiliation listed"}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-muted-foreground">Hold expires</dt><dd className="mt-0.5 font-medium text-foreground">{formatSlotDateTime(appointment.holdExpiresAt)}</dd></div>
                </dl>
                <div className="mt-4 rounded-xl border border-border/80 bg-card px-4 py-3">
                  <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Symptom note</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-foreground">{appointment.symptomNote}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {appointment.status === "Pending" && appointment.paymentStatus === "Unpaid" && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCancelTarget(appointment)}
                    >
                      <XCircle aria-hidden="true" />
                      Cancel appointment
                    </Button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-[2rem] border border-border bg-card p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <Clock3 className="size-5 text-primary" aria-hidden="true" />
          <h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">Past appointments</h2>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">Completed and cancelled appointments.</p>
        {past.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            No past appointments yet.
          </div>
        ) : (
          <div className="mt-6 grid gap-4">
            {past.map((appointment) => (
              <article key={appointment.id} className="rounded-2xl border border-border bg-background/60 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-heading text-xl tracking-[-0.02em] text-foreground">{appointment.doctor.professionalName}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{appointment.doctor.specialtyOrDepartment} · {formatSlotDateLabel(appointment.date)} · {formatSlotTimeRange(appointment.startTime, appointment.endTime)}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone(appointment.status)}`}>{appointment.status}</span>
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${paymentTone(appointment.paymentStatus)}`}>{appointment.paymentStatus}</span>
                  </div>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{appointment.mode} · {formatBdtFromMinor(appointment.feeMinor)}{appointment.clinicAffiliation ? ` · ${appointment.clinicAffiliation}` : ""}</p>
                {appointment.cancellationReason && (
                  <p className="mt-2 text-sm text-muted-foreground">Reason: {appointment.cancellationReason}</p>
                )}
                {appointment.status === "Completed" && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button type="button" variant="outline" onClick={() => void downloadDocument(appointment.id, "consultation-note")} disabled={docBusy === `consultation-note:${appointment.id}`}>
                      {docBusy === `consultation-note:${appointment.id}` ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />}
                      Consultation note PDF
                    </Button>
                    <Button type="button" variant="outline" onClick={() => void downloadDocument(appointment.id, "prescription")} disabled={docBusy === `prescription:${appointment.id}`}>
                      {docBusy === `prescription:${appointment.id}` ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />}
                      Prescription PDF
                    </Button>
                    <Button type="button" onClick={() => void openReview(appointment)}>
                      Review visit
                    </Button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-[2rem] border border-border bg-card p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <CreditCard className="size-5 text-primary" aria-hidden="true" />
          <h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">Payment history</h2>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">Payment attempts and verified receipts for your appointments.</p>
        {payments.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            No payment records yet.
          </div>
        ) : (
          <div className="mt-6 grid gap-4">
            {payments.map((item) => (
              <article key={item.payment.id} className="rounded-2xl border border-border bg-background/60 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground">{item.appointment?.doctorProfessionalName ?? "Appointment payment"}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {item.appointment ? `${item.appointment.specialtyOrDepartment} · ${formatSlotDateLabel(item.appointment.date)} · ${formatSlotTimeRange(item.appointment.startTime, item.appointment.endTime)}` : `Appointment ${item.payment.appointmentId}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${paymentTone(item.appointment?.paymentStatus ?? "Unpaid")}`}>{item.appointment?.paymentStatus ?? "Unpaid"}</span>
                    <span className="inline-flex rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">{item.payment.status}</span>
                  </div>
                </div>
                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div><dt className="text-muted-foreground">Amount</dt><dd className="mt-0.5 font-semibold text-foreground">{formatBdtFromMinor(item.payment.amountMinor)}</dd></div>
                  <div><dt className="text-muted-foreground">Created</dt><dd className="mt-0.5 font-medium text-foreground">{formatSlotDateTime(item.payment.createdAt)}</dd></div>
                  <div><dt className="text-muted-foreground">Paid at</dt><dd className="mt-0.5 font-medium text-foreground">{item.payment.paidAt ? formatSlotDateTime(item.payment.paidAt) : "Not paid"}</dd></div>
                  <div><dt className="text-muted-foreground">Reference</dt><dd className="mt-0.5 break-all font-medium text-foreground">{item.payment.stripePaymentIntentId ?? item.payment.stripeSessionId ?? "—"}</dd></div>
                </dl>
                {item.payment.status === "succeeded" && item.appointment?.paymentStatus === "Paid" && (
                  <div className="mt-4">
                    <Button type="button" variant="outline" onClick={() => void downloadReceipt(item.payment.id)} disabled={receiptId === item.payment.id}>
                      {receiptId === item.payment.id ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />}
                      Download receipt
                    </Button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => { if (!open && !cancellingId) setCancelTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this appointment?</DialogTitle>
            <DialogDescription>
              This cancels only a pending, unpaid appointment. If checkout was started, CareSync will try to expire the Stripe Checkout Session before releasing the slot.
            </DialogDescription>
          </DialogHeader>
          {cancelTarget && (
            <div className="mt-4 rounded-2xl border border-border bg-background/60 p-4 text-sm">
              <p className="font-semibold text-foreground">{cancelTarget.doctor.professionalName}</p>
              <p className="mt-1 text-muted-foreground">{formatSlotDateLabel(cancelTarget.date)} · {formatSlotTimeRange(cancelTarget.startTime, cancelTarget.endTime)}</p>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCancelTarget(null)} disabled={Boolean(cancellingId)}>Keep appointment</Button>
            <Button type="button" className="bg-destructive text-white hover:bg-destructive/90" onClick={() => void confirmCancel()} disabled={Boolean(cancellingId)}>
              {cancellingId ? <Loader2 className="animate-spin" aria-hidden="true" /> : <XCircle aria-hidden="true" />}
              Cancel appointment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(reviewTarget)} onOpenChange={(open) => { if (!open && !reviewSaving) setReviewTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Appointment review</DialogTitle>
            <DialogDescription>
              {existingReview ? "You have already submitted a review for this completed appointment." : "Rate your completed appointment. Reviews can only be submitted once."}
            </DialogDescription>
          </DialogHeader>
          {reviewLoading ? (
            <div className="flex items-center gap-2 py-4 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading review...</div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="review-rating">Rating (1-5)</label>
                <select id="review-rating" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={rating} onChange={(e) => setRating(Number(e.target.value))} disabled={Boolean(existingReview) || reviewSaving}>
                  {[5,4,3,2,1].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground" htmlFor="review-comment">Comment (optional)</label>
                <textarea id="review-comment" className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={comment} onChange={(e) => setComment(e.target.value)} disabled={Boolean(existingReview) || reviewSaving} maxLength={1000} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setReviewTarget(null)} disabled={reviewSaving}>Close</Button>
            {!existingReview && !reviewLoading && (
              <Button type="button" onClick={() => void submitReview()} disabled={reviewSaving}>
                {reviewSaving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                Submit review
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
