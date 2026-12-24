"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  Loader2,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { ApiError, apiRequest, getApiErrorMessage } from "@/lib/api";
import type { PaymentStatusView } from "@/lib/payment-types";
import {
  formatBdtFromMinor,
  formatSlotDateLabel,
  formatSlotDateTime,
  formatSlotTimeRange,
} from "@/lib/slot-types";

type PaymentStatusPageProps = {
  appointmentId: string | null;
  sessionId: string | null;
  variant: "success" | "cancel" | "fail";
};

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string; authRequired: boolean }
  | { status: "ready"; data: PaymentStatusView };

const variantCopy = {
  success: {
    title: "Payment status",
    description:
      "This page shows the backend-verified payment and appointment status. A Stripe redirect alone does not confirm payment.",
  },
  cancel: {
    title: "Checkout cancelled",
    description:
      "You left Stripe Checkout before completing payment. This page shows the current backend-verified appointment and payment status.",
  },
  fail: {
    title: "Payment not completed",
    description:
      "The payment was not completed. This page shows the current backend-verified appointment and payment status.",
  },
} as const;

function statusTone(status: "Paid" | "Unpaid") {
  return status === "Paid"
    ? "bg-primary/10 text-primary"
    : "bg-amber-500/15 text-amber-800 dark:text-amber-300";
}

export function PaymentStatusPage({
  appointmentId,
  sessionId,
  variant,
}: PaymentStatusPageProps) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!appointmentId) {
        if (!cancelled) {
          setState({
            status: "error",
            message: "Missing appointment information.",
            authRequired: false,
          });
        }
        return;
      }

      if (!cancelled) {
        setState({ status: "loading" });
      }

      try {
        const query = sessionId
          ? `?session_id=${encodeURIComponent(sessionId)}`
          : "";
        const data = await apiRequest<PaymentStatusView>(
          `/api/payments/status/${encodeURIComponent(appointmentId)}${query}`,
        );
        if (!cancelled) {
          setState({ status: "ready", data });
        }
      } catch (error) {
        if (cancelled) {
          return;
        }
        const authRequired = error instanceof ApiError && error.status === 401;
        setState({
          status: "error",
          message: authRequired
            ? "Sign in as the patient who owns this appointment to view payment status."
            : getApiErrorMessage(
                error,
                "We couldn't load the verified payment status.",
              ),
          authRequired,
        });
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [appointmentId, sessionId, variant]);

  async function refresh() {
    if (!appointmentId) {
      return;
    }

    setState({ status: "loading" });
    try {
      const query = sessionId
        ? `?session_id=${encodeURIComponent(sessionId)}`
        : "";
      const data = await apiRequest<PaymentStatusView>(
        `/api/payments/status/${encodeURIComponent(appointmentId)}${query}`,
      );
      setState({ status: "ready", data });
    } catch (error) {
      const authRequired = error instanceof ApiError && error.status === 401;
      setState({
        status: "error",
        message: authRequired
          ? "Sign in as the patient who owns this appointment to view payment status."
          : getApiErrorMessage(
              error,
              "We couldn't load the verified payment status.",
            ),
        authRequired,
      });
    }
  }

  const copy = variantCopy[variant];

  return (
    <section className="border-b border-border/70 py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
          Payment
        </p>
        <h1 className="mt-2 font-heading text-4xl leading-tight tracking-[-0.03em] text-foreground sm:text-5xl">
          {copy.title}
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
          {copy.description}
        </p>

        <div className="mt-8 rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8">
          {state.status === "loading" && (
            <div
              role="status"
              className="flex items-center gap-2.5 text-sm text-muted-foreground"
            >
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Loading verified payment status…
            </div>
          )}

          {state.status === "error" && (
            <div className="space-y-4">
              <div
                role="alert"
                className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p>{state.message}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {state.authRequired ? (
                  <Button asChild>
                    <Link href="/login">Sign in</Link>
                  </Button>
                ) : (
                  <Button type="button" variant="outline" onClick={() => void refresh()}>
                    <RefreshCw aria-hidden="true" />
                    Try again
                  </Button>
                )}
                <Button asChild variant="outline">
                  <Link href="/">Back to home</Link>
                </Button>
              </div>
            </div>
          )}

          {state.status === "ready" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {state.data.appointment.doctorProfessionalName}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {formatSlotDateLabel(state.data.appointment.date)} ·{" "}
                    {formatSlotTimeRange(
                      state.data.appointment.startTime,
                      state.data.appointment.endTime,
                    )}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${statusTone(
                    state.data.appointment.paymentStatus,
                  )}`}
                >
                  {state.data.appointment.paymentStatus === "Paid" ? (
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Clock3 className="size-3.5" aria-hidden="true" />
                  )}
                  {state.data.appointment.paymentStatus}
                </span>
              </div>

              <div
                className="rounded-2xl border border-border bg-background/60 px-4 py-3 text-sm leading-6 text-foreground"
                role="status"
              >
                {state.data.message}
              </div>

              <dl className="grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Appointment status</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {state.data.appointment.status}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Payment status</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {state.data.appointment.paymentStatus}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Fee</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {formatBdtFromMinor(state.data.appointment.feeMinor)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Hold expires</dt>
                  <dd className="mt-1 font-semibold text-foreground">
                    {formatSlotDateTime(state.data.appointment.holdExpiresAt)}
                  </dd>
                </div>
                {state.data.payment?.status && (
                  <div>
                    <dt className="text-muted-foreground">Checkout status</dt>
                    <dd className="mt-1 font-semibold text-foreground">
                      {state.data.payment.status}
                    </dd>
                  </div>
                )}
                {state.data.payment?.reconciliationState && (
                  <div>
                    <dt className="text-muted-foreground">Reconciliation</dt>
                    <dd className="mt-1 font-semibold text-foreground">
                      {state.data.payment.reconciliationState}
                    </dd>
                  </div>
                )}
              </dl>

              {state.data.payment?.manualReviewReason && (
                <div className="flex gap-2.5 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-3 text-sm leading-6 text-amber-900 dark:text-amber-200">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <p>{state.data.payment.manualReviewReason}</p>
                </div>
              )}

              <div className="flex flex-wrap gap-2 border-t border-border pt-5">
                <Button type="button" variant="outline" onClick={() => void refresh()}>
                  <RefreshCw aria-hidden="true" />
                  Refresh status
                </Button>
                <Button asChild variant="outline">
                  <Link href="/">Home</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
