"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CalendarClock,
  CircleAlert,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Video,
} from "lucide-react";
import { toast } from "@/lib/toast";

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
import {
  ApiError,
  apiRequest,
  getApiErrorField,
  getApiErrorMessage,
} from "@/lib/api";
import {
  APPOINTMENT_HOLD_MINUTES,
  SYMPTOM_NOTE_MAX_LENGTH,
  SYMPTOM_NOTE_MIN_LENGTH,
  type Appointment,
} from "@/lib/appointment-types";
import {
  describeSlotClinic,
  formatBdtFromMinor,
  formatSlotDateLabel,
  formatSlotDateTime,
  formatSlotTimeRange,
  type PublicDoctorAvailability,
  type PublicSlot,
} from "@/lib/slot-types";

const textareaClassName =
  "flex min-h-32 w-full resize-y rounded-xl border border-input bg-background px-3.5 py-3 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm";

type BookingDialogProps = {
  doctor: PublicDoctorAvailability["doctor"];
  slot: PublicSlot;
  onClose: () => void;
  onBooked: () => void;
  onRefresh: () => void;
};

type AppointmentResponse = {
  appointment: Appointment;
};

type CheckoutResponse = {
  appointmentId: string;
  paymentAttemptId: string;
  checkoutUrl: string;
  reusedExistingSession: boolean;
  expiresAt: string;
};

function getDashboardPath(role: "DOCTOR" | "ADMIN"): string {
  return role === "ADMIN" ? "/dashboard/admin" : "/dashboard/operator";
}

export function BookingDialog({
  doctor,
  slot,
  onClose,
  onBooked,
  onRefresh,
}: BookingDialogProps) {
  const { user, status } = useAuth();
  const [symptomNote, setSymptomNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [startingCheckout, setStartingCheckout] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const noteId = useId();
  const noteErrorId = `${noteId}-error`;
  const noteHelpId = `${noteId}-help`;

  const returnTo = `/doctors/${doctor.id}`;
  const loginHref = `/login?next=${encodeURIComponent(returnTo)}`;

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      onClose();
    }
  }

  function updateSymptomNote(value: string) {
    setSymptomNote(value);
    setFormError(null);
    setFieldError(null);
    setConflict(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || appointment) {
      return;
    }

    const trimmed = symptomNote.replace(/\r\n?/g, "\n").trim();
    if (trimmed.length < SYMPTOM_NOTE_MIN_LENGTH) {
      setFieldError(
        `Describe your symptoms in at least ${SYMPTOM_NOTE_MIN_LENGTH} characters.`,
      );
      return;
    }

    if (trimmed.length > SYMPTOM_NOTE_MAX_LENGTH) {
      setFieldError(
        `Keep your symptom note to ${SYMPTOM_NOTE_MAX_LENGTH} characters or fewer.`,
      );
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFieldError(null);
    setConflict(false);

    try {
      const result = await apiRequest<AppointmentResponse>("/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          slotId: slot.id,
          symptomNote: trimmed,
        }),
      });

      setAppointment(result.appointment);
      toast.success("Appointment slot reserved. Continue to secure payment.");
      onBooked();
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't reserve this slot. Please try again.",
      );

      if (error instanceof ApiError && error.status === 409) {
        setConflict(true);
        setFormError(message);
        onBooked();
      } else if (getApiErrorField(error) === "symptomNote") {
        setFieldError(message);
      } else {
        setFormError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStartCheckout() {
    if (!appointment || startingCheckout) {
      return;
    }

    setStartingCheckout(true);
    setFormError(null);

    try {
      const result = await apiRequest<CheckoutResponse>(
        `/api/payments/checkout/${encodeURIComponent(appointment.id)}`,
        { method: "POST" },
      );

      window.location.assign(result.checkoutUrl);
    } catch (error) {
      setFormError(
        getApiErrorMessage(
          error,
          "We couldn't start secure checkout. Please try again.",
        ),
      );
      setStartingCheckout(false);
    }
  }

  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {appointment
              ? "Slot reserved"
              : `Book with ${doctor.professionalName}`}
          </DialogTitle>
          <DialogDescription>
            {appointment
              ? "Your appointment is pending payment. Review the reservation details below."
              : "Review this consultation, then describe your symptoms. Only you and the assigned doctor can read your symptom note."}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 space-y-5">
          <div className="rounded-2xl border border-border bg-background/60 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-heading text-lg leading-tight tracking-[-0.02em] text-foreground">
                  {formatSlotDateLabel(slot.date)}
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {formatSlotTimeRange(slot.startTime, slot.endTime)}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Asia/Dhaka time
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
                <CalendarClock className="size-3.5" aria-hidden="true" />
                {doctor.specialtyOrDepartment}
              </span>
            </div>

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Consultation fee</dt>
                <dd className="mt-0.5 font-semibold text-foreground">
                  {formatBdtFromMinor(slot.feeMinor)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Mode</dt>
                <dd className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-foreground">
                  {slot.mode === "Online" ? (
                    <Video className="size-3.5 text-primary" aria-hidden="true" />
                  ) : (
                    <MapPin className="size-3.5 text-primary" aria-hidden="true" />
                  )}
                  {slot.mode}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Clinic</dt>
                <dd className="mt-0.5 font-medium leading-6 text-foreground">
                  {describeSlotClinic(slot.clinicAffiliation, slot.mode)}
                </dd>
              </div>
            </dl>
          </div>

          {status === "loading" && (
            <div
              role="status"
              className="flex items-center gap-2.5 rounded-2xl border border-border bg-background/60 px-4 py-3 text-sm text-muted-foreground"
            >
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Checking your account…
            </div>
          )}

          {status === "unauthenticated" && (
            <div className="rounded-2xl border border-border bg-background/60 p-4">
              <p className="text-sm leading-6 text-foreground">
                Sign in with a patient account to reserve this slot and submit
                your symptom note.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild size="sm">
                  <Link href={loginHref}>Sign in to book</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/register">Create a patient account</Link>
                </Button>
              </div>
            </div>
          )}

          {status === "authenticated" && user && user.role !== "PATIENT" && (
            <div className="rounded-2xl border border-border bg-background/60 p-4">
              <p className="text-sm leading-6 text-foreground">
                Only patient accounts can book appointments. Your current
                account is a {user.role === "DOCTOR" ? "doctor" : "administrator"}{" "}
                account.
              </p>
              <div className="mt-4">
                <Button asChild variant="outline" size="sm">
                  <Link href={getDashboardPath(user.role)}>
                    Go to dashboard
                  </Link>
                </Button>
              </div>
            </div>
          )}

          {status === "authenticated" && user?.role === "PATIENT" && !appointment && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && (
                <div
                  id="booking-form-error"
                  role="alert"
                  className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
                >
                  <CircleAlert
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>{formError}</p>
                </div>
              )}

              {conflict ? (
                <div className="rounded-2xl border border-border bg-background/60 p-4">
                  <p className="text-sm leading-6 text-foreground">
                    Availability has been refreshed. Choose another open slot to
                    continue booking.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        onRefresh();
                        onClose();
                      }}
                    >
                      <RefreshCw aria-hidden="true" />
                      See updated availability
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <label
                      htmlFor={noteId}
                      className="block text-sm font-semibold text-foreground"
                    >
                      Symptoms and reason for visit
                    </label>
                    <textarea
                      id={noteId}
                      name="symptomNote"
                      required
                      rows={5}
                      maxLength={SYMPTOM_NOTE_MAX_LENGTH}
                      value={symptomNote}
                      onChange={(event) =>
                        updateSymptomNote(event.target.value)
                      }
                      placeholder="Describe your symptoms, when they started, and anything the doctor should know before the consultation."
                      className={textareaClassName}
                      aria-invalid={Boolean(fieldError)}
                      aria-describedby={
                        fieldError ? `${noteErrorId} ${noteHelpId}` : noteHelpId
                      }
                      disabled={submitting}
                    />
                    {fieldError && (
                      <p
                        id={noteErrorId}
                        className="text-sm leading-6 text-destructive"
                      >
                        {fieldError}
                      </p>
                    )}
                    <p
                      id={noteHelpId}
                      className="flex items-start gap-1.5 text-xs leading-5 text-muted-foreground"
                    >
                      <ShieldCheck
                        className="mt-0.5 size-3.5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      Visible only to you and the assigned doctor. Minimum{" "}
                      {SYMPTOM_NOTE_MIN_LENGTH} characters, maximum{" "}
                      {SYMPTOM_NOTE_MAX_LENGTH}.
                    </p>
                  </div>

                  <div className="flex items-start gap-2 rounded-2xl border border-border bg-secondary/50 px-4 py-3 text-xs leading-5 text-muted-foreground">
                    <Clock
                      className="mt-0.5 size-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <p>
                      Reserving creates a pending appointment and holds this slot
                      for {APPOINTMENT_HOLD_MINUTES} minutes. Payment is required
                      to confirm. After reservation, you&apos;ll continue to Stripe
                      Checkout. An unpaid reservation is released automatically
                      when the hold expires.
                    </p>
                  </div>

                  <DialogFooter>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={onClose}
                      disabled={submitting}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" disabled={submitting} aria-busy={submitting}>
                      {submitting ? (
                        <>
                          <Loader2 className="animate-spin" aria-hidden="true" />
                          Reserving slot…
                        </>
                      ) : (
                        <>
                          Reserve slot
                          <CalendarCheck aria-hidden="true" />
                        </>
                      )}
                    </Button>
                  </DialogFooter>
                </>
              )}
            </form>
          )}

          {appointment && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                    <CalendarCheck className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">
                      Pending payment
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Appointment status: {appointment.status} · Payment:{" "}
                      {appointment.paymentStatus}
                    </p>
                  </div>
                </div>

                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Date</dt>
                    <dd className="mt-0.5 font-semibold text-foreground">
                      {formatSlotDateLabel(appointment.date)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Time</dt>
                    <dd className="mt-0.5 font-semibold text-foreground">
                      {formatSlotTimeRange(
                        appointment.startTime,
                        appointment.endTime,
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Doctor</dt>
                    <dd className="mt-0.5 font-semibold text-foreground">
                      {appointment.doctor.professionalName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Fee</dt>
                    <dd className="mt-0.5 font-semibold text-foreground">
                      {formatBdtFromMinor(appointment.feeMinor)}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-muted-foreground">Hold expires</dt>
                    <dd className="mt-0.5 font-semibold text-foreground">
                      {formatSlotDateTime(appointment.holdExpiresAt)}
                    </dd>
                  </div>
                </dl>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <p>{formError}</p>
                </div>
              )}

              <p className="text-xs leading-5 text-muted-foreground">
                Payment is required to confirm this appointment. You will be
                redirected to Stripe Checkout. If payment is not completed
                before the hold expires, the appointment is cancelled and the
                slot is released for other patients.
              </p>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={onClose} disabled={startingCheckout}>
                  Close
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    void handleStartCheckout();
                  }}
                  disabled={startingCheckout}
                  aria-busy={startingCheckout}
                >
                  {startingCheckout ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      Starting secure checkout…
                    </>
                  ) : (
                    <>
                      <CreditCard aria-hidden="true" />
                      Continue to Stripe Checkout
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
