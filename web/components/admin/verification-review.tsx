"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CircleAlert,
  Clock,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
  Check,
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
import { apiRequest, getApiErrorMessage } from "@/lib/api";
import {
  APPLICATION_STATUS_LABELS,
  formatDocumentSize,
  formatVerificationDateTime,
  getDoctorApplicationStatusTone,
  type DoctorApplication,
  type LicenseDocument,
  type SubmittedApplicationSummary,
  type VerificationBadge,
} from "@/lib/doctor-verification-types";
import { cn } from "@/lib/utils";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

type StatusFilter = "Pending" | "Approved" | "Rejected" | "All";

const STATUS_FILTERS: StatusFilter[] = ["Pending", "Approved", "Rejected", "All"];

const textareaClassName =
  "flex min-h-28 w-full resize-y rounded-xl border border-input bg-background px-3.5 py-3 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm";

type DocumentsState = {
  ownerId: string;
  documents: LicenseDocument[];
  error: string | null;
};

function ReviewMessage({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "error";
  children: React.ReactNode;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-[2rem] border px-6 py-10 text-center text-sm leading-6",
        tone === "error"
          ? "border-destructive/25 bg-destructive/10 text-destructive"
          : "border-border bg-card text-muted-foreground",
      )}
    >
      {children}
    </div>
  );
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        {label}
      </dt>
      <dd className="mt-1 text-sm leading-6 text-foreground">{children}</dd>
    </div>
  );
}

export function AdminVerificationReview({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const { user, status } = useAuth();
  const router = useRouter();

  const [applications, setApplications] = useState<SubmittedApplicationSummary[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("Pending");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const [documentsState, setDocumentsState] = useState<DocumentsState | null>(
    null,
  );

  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [badgeOpen, setBadgeOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<
    "approve" | "reject" | "badge" | null
  >(null);

  const fetchApplications = useCallback(async () => {
    const data = await apiRequest<{
      applications: SubmittedApplicationSummary[];
    }>("/api/admin/doctor-applications");
    return data.applications;
  }, []);

  const refreshApplications = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setApplications(await fetchApplications());
    } catch (error) {
      setLoadError(
        getApiErrorMessage(
          error,
          "We couldn't load the doctor applications. Please try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [fetchApplications]);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }

    if (status !== "authenticated" || user?.role !== "ADMIN") {
      return;
    }

    let cancelled = false;
    fetchApplications()
      .then((applicationsList) => {
        if (cancelled) {
          return;
        }
        setApplications(applicationsList);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        setLoadError(
          getApiErrorMessage(
            error,
            "We couldn't load the doctor applications. Please try again.",
          ),
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [status, user, router, fetchApplications]);

  const fallbackSelected =
    applications.find((item) => item.application.status === "Pending") ??
    applications[0] ??
    null;
  const selected =
    applications.find((item) => item.userId === selectedUserId) ??
    fallbackSelected;
  const selectedId = selected?.userId ?? null;

  useEffect(() => {
    if (!selectedId) {
      return;
    }

    let cancelled = false;
    apiRequest<{ documents: LicenseDocument[] }>(
      `/api/admin/doctor-applications/${selectedId}/documents`,
    )
      .then((data) => {
        if (!cancelled) {
          setDocumentsState({
            ownerId: selectedId,
            documents: data.documents,
            error: null,
          });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setDocumentsState({
            ownerId: selectedId,
            documents: [],
            error: getApiErrorMessage(
              error,
              "We couldn't load this applicant's documents. Please try again.",
            ),
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId]);

  const documentsForSelected =
    selectedId && documentsState?.ownerId === selectedId
      ? documentsState
      : null;

  const counts = {
    Pending: applications.filter(
      (item) => item.application.status === "Pending",
    ).length,
    Approved: applications.filter(
      (item) => item.application.status === "Approved",
    ).length,
    Rejected: applications.filter(
      (item) => item.application.status === "Rejected",
    ).length,
    All: applications.length,
  };

  const filteredApplications = applications.filter(
    (item) => statusFilter === "All" || item.application.status === statusFilter,
  );

  function updateApplication(
    userId: string,
    application: DoctorApplication,
  ) {
    setApplications((current) =>
      current.map((item) =>
        item.userId === userId ? { ...item, application } : item,
      ),
    );
  }

  async function handleApprove() {
    if (!selected || actionBusy) {
      return;
    }

    setActionBusy("approve");
    try {
      const data = await apiRequest<{ application: DoctorApplication }>(
        `/api/admin/doctor-applications/${selected.userId}/approve`,
        { method: "PUT" },
      );
      updateApplication(selected.userId, data.application);
      setApproveOpen(false);
      toast.success(`${selected.name}'s application was approved.`);
    } catch (error) {
      setApproveOpen(false);
      toast.error(
        getApiErrorMessage(
          error,
          "We couldn't approve this application. Please refresh and try again.",
        ),
      );
      void refreshApplications();
    } finally {
      setActionBusy(null);
    }
  }

  async function handleReject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || actionBusy) {
      return;
    }

    const trimmed = feedback.trim();
    if (trimmed.length < 10 || trimmed.length > 500) {
      setFeedbackError(
        "Rejection feedback must be between 10 and 500 characters long.",
      );
      return;
    }

    setActionBusy("reject");
    setFeedbackError(null);
    try {
      const data = await apiRequest<{ application: DoctorApplication }>(
        `/api/admin/doctor-applications/${selected.userId}/reject`,
        {
          method: "PUT",
          body: JSON.stringify({ feedback: trimmed }),
        },
      );
      updateApplication(selected.userId, data.application);
      setRejectOpen(false);
      setFeedback("");
      toast.success(`${selected.name}'s application was rejected.`);
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't reject this application. Please refresh and try again.",
      );
      setFeedbackError(message);
      toast.error(message);
      void refreshApplications();
    } finally {
      setActionBusy(null);
    }
  }

  async function handleBadgeChange(nextStatus: "Granted" | "NotGranted") {
    if (!selected || actionBusy) {
      return;
    }

    setActionBusy("badge");
    try {
      const data = await apiRequest<{ badge: VerificationBadge }>(
        `/api/admin/users/${selected.userId}/verification-badge`,
        {
          method: "PUT",
          body: JSON.stringify({ status: nextStatus }),
        },
      );
      setApplications((current) =>
        current.map((item) =>
          item.userId === selected.userId ? { ...item, badge: data.badge } : item,
        ),
      );
      setBadgeOpen(false);
      toast.success(
        nextStatus === "Granted"
          ? "Verification badge granted."
          : "Verification badge removed.",
      );
    } catch (error) {
      setBadgeOpen(false);
      toast.error(
        getApiErrorMessage(
          error,
          "We couldn't update the verification badge. Please try again.",
        ),
      );
    } finally {
      setActionBusy(null);
    }
  }

  if (status === "loading") {
    return (
      <ReviewMessage>
        <span className="inline-flex items-center gap-2.5">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Checking your account…
        </span>
      </ReviewMessage>
    );
  }

  if (status === "unauthenticated") {
    return (
      <ReviewMessage>
        <span className="inline-flex items-center gap-2.5">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Redirecting you to sign in…
        </span>
      </ReviewMessage>
    );
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <ReviewMessage tone="error">
        Doctor verification review is available to administrators only.
      </ReviewMessage>
    );
  }

  if (loading) {
    return (
      <ReviewMessage>
        <span className="inline-flex items-center gap-2.5">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Loading doctor applications…
        </span>
      </ReviewMessage>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="rounded-[2rem] border border-destructive/25 bg-destructive/10 px-6 py-8 text-center text-sm leading-6 text-destructive"
      >
        <p>{loadError}</p>
        <Button
          type="button"
          variant="outline"
          className="mt-4 bg-background/70"
          onClick={() => {
            void refreshApplications();
          }}
        >
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  const detailApplication = selected?.application ?? null;
  const badgeGranted = selected?.badge.status === "Granted";
  const staleSubmission = Boolean(
    detailApplication &&
      detailApplication.status === "Pending" &&
      detailApplication.submittedAt !== null &&
      detailApplication.revision !== detailApplication.submittedRevision,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Filter doctor applications by status"
          className="flex flex-wrap gap-2"
        >
          {STATUS_FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              role="tab"
              aria-selected={statusFilter === filter}
              onClick={() => setStatusFilter(filter)}
              className={cn(
                "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
                statusFilter === filter
                  ? "border-primary/30 bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                  : "border-border bg-background/70 text-muted-foreground hover:bg-accent/60 hover:text-foreground",
              )}
            >
              {filter === "All" ? "All" : APPLICATION_STATUS_LABELS[filter]}
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-xs tabular-nums",
                  statusFilter === filter
                    ? "bg-primary-foreground text-primary"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {counts[filter]}
              </span>
            </button>
          ))}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void refreshApplications();
          }}
        >
          <RefreshCw aria-hidden="true" />
          Refresh queue
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:items-start">
        <section
          aria-labelledby="review-queue-title"
          className="min-w-0 rounded-[2rem] border border-border bg-card p-5 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-6"
        >
          <h2
            id="review-queue-title"
            className="font-heading text-xl leading-tight tracking-[-0.02em] text-foreground"
          >
            Submitted applications
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
            Only submitted applications appear here. Draft applications that
            have never been submitted stay hidden from reviewers.
          </p>

          <div className="mt-5 space-y-3">
            {filteredApplications.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                {statusFilter === "All"
                  ? "No doctor applications have been submitted yet."
                  : `No ${APPLICATION_STATUS_LABELS[statusFilter as Exclude<StatusFilter, "All">].toLowerCase()} applications.`}
              </p>
            ) : (
              <ul className="space-y-3">
                {filteredApplications.map((item) => {
                  const active = item.userId === selectedId;
                  return (
                    <li key={item.userId}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedUserId(item.userId)}
                        className={cn(
                          "w-full rounded-2xl border px-4 py-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                          active
                            ? "border-primary/40 bg-primary/5"
                            : "border-border bg-background/60 hover:border-primary/25 hover:bg-accent/40",
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {item.application.details.professionalName ||
                                item.name}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {item.name} · {item.email}
                            </p>
                            <p className="mt-1.5 truncate text-xs text-muted-foreground">
                              {item.application.details.specialtyOrDepartment ||
                                "Specialty not provided"}{" "}
                              · Rev {item.application.revision}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1.5">
                            <span
                              className={cn(
                                "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
                                getDoctorApplicationStatusTone(
                                  item.application.status,
                                ),
                              )}
                            >
                              {APPLICATION_STATUS_LABELS[item.application.status]}
                            </span>
                            {item.badge.status === "Granted" && (
                              <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                                <BadgeCheck
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                                Badge
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Clock className="size-3.5" aria-hidden="true" />
                          Submitted{" "}
                          {formatVerificationDateTime(
                            item.application.submittedAt,
                          )}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section
          aria-labelledby="review-detail-title"
          className={`min-w-0 rounded-[2rem] border p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 0) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}
        >
          {!selected || !detailApplication ? (
            <p className="rounded-2xl border border-dashed border-border px-4 py-12 text-center text-sm text-muted-foreground">
              Select an application from the queue to review its details and
              license documents.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
                    Application review
                  </p>
                  <h2
                    id="review-detail-title"
                    className="mt-2 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
                  >
                    {detailApplication.details.professionalName || selected.name}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {selected.name} · {selected.email}
                  </p>
                </div>
                <span
                  className={cn(
                    "inline-flex rounded-full px-3 py-1.5 text-xs font-semibold",
                    getDoctorApplicationStatusTone(detailApplication.status),
                  )}
                >
                  {APPLICATION_STATUS_LABELS[detailApplication.status]}
                </span>
              </div>

              {staleSubmission && (
                <div
                  role="status"
                  className="mt-5 flex gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm leading-6 text-amber-800 dark:text-amber-200"
                >
                  <CircleAlert
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>
                    The doctor edited this application after the reviewed
                    submission. Decisions will be refused as stale until the
                    doctor resubmits the latest revision.
                  </p>
                </div>
              )}

              {detailApplication.status === "Rejected" &&
                detailApplication.rejectionFeedback && (
                  <div className="mt-5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive">
                    <p className="font-semibold">Rejection feedback</p>
                    <p className="mt-1">
                      {detailApplication.rejectionFeedback}
                    </p>
                  </div>
                )}

              <dl className="mt-6 grid gap-5 sm:grid-cols-2">
                <DetailRow label="Specialty or department">
                  {detailApplication.details.specialtyOrDepartment || "—"}
                </DetailRow>
                <DetailRow label="Medical license">
                  {detailApplication.details.medicalLicense || "—"}
                </DetailRow>
                <DetailRow label="Qualifications">
                  {detailApplication.details.qualifications.length > 0 ? (
                    <ul className="list-disc space-y-1 pl-4">
                      {detailApplication.details.qualifications.map(
                        (qualification) => (
                          <li key={qualification}>{qualification}</li>
                        ),
                      )}
                    </ul>
                  ) : (
                    "—"
                  )}
                </DetailRow>
                <DetailRow label="Experience">
                  <span className="whitespace-pre-line">
                    {detailApplication.details.experience || "—"}
                  </span>
                </DetailRow>
                <DetailRow label="Clinic affiliation">
                  {detailApplication.details.clinicAffiliation ?? "Not provided"}
                </DetailRow>
                <DetailRow label="City">
                  {detailApplication.details.city ?? "Not provided"}
                </DetailRow>
                <DetailRow label="Consultation modes">
                  {detailApplication.details.modes.length > 0
                    ? detailApplication.details.modes.join(", ")
                    : "—"}
                </DetailRow>
                <DetailRow label="Revision">
                  Revision {detailApplication.revision} · Submitted revision{" "}
                  {detailApplication.submittedRevision}
                </DetailRow>
                <DetailRow label="Last submitted">
                  {formatVerificationDateTime(detailApplication.submittedAt)}
                </DetailRow>
                <DetailRow label="Last reviewed">
                  {formatVerificationDateTime(detailApplication.reviewedAt)}
                </DetailRow>
                <DetailRow label="Application ID">
                  <span className="font-mono text-xs break-all">
                    {detailApplication.applicationId}
                  </span>
                </DetailRow>
              </dl>

              <div className="mt-7 border-t border-border pt-6">
                <h3 className="font-heading text-lg leading-tight tracking-[-0.01em] text-foreground">
                  License documents
                </h3>
                <div className="mt-3 space-y-3">
                  {documentsForSelected === null ? (
                    <p
                      role="status"
                      className="flex items-center gap-2 text-sm text-muted-foreground"
                    >
                      <Loader2
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                      Loading documents…
                    </p>
                  ) : documentsForSelected.error ? (
                    <p role="alert" className="text-sm text-destructive">
                      {documentsForSelected.error}
                    </p>
                  ) : documentsForSelected.documents.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">
                      This applicant has not uploaded any license documents.
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {documentsForSelected.documents.map((document) => (
                        <li
                          key={document._id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-background/60 px-4 py-3"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                              <FileText className="size-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {document.name}
                              </p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {formatDocumentSize(document.size)} · Uploaded{" "}
                                {formatVerificationDateTime(
                                  document.uploadedAt,
                                )}
                              </p>
                            </div>
                          </div>
                          <Button asChild variant="outline" size="sm">
                            <a
                              href={`/api/admin/doctor-applications/${selected.userId}/documents/${document._id}`}
                              download={document.name}
                            >
                              <Download aria-hidden="true" />
                              Download
                            </a>
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="mt-7 border-t border-border pt-6">
                <h3 className="font-heading text-lg leading-tight tracking-[-0.01em] text-foreground">
                  Application decision
                </h3>
                <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                  Approving the pending revision makes this doctor eligible to
                  offer consultations once their account is active. Rejection
                  requires feedback for the doctor.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button
                    type="button"
                    disabled={
                      detailApplication.status !== "Pending" ||
                      actionBusy !== null
                    }
                    onClick={() => setApproveOpen(true)}
                  >
                    <Check aria-hidden="true" />
                    Approve application
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={
                      detailApplication.status !== "Pending" ||
                      actionBusy !== null
                    }
                    onClick={() => {
                      setFeedbackError(null);
                      setRejectOpen(true);
                    }}
                    className="border-destructive/30 text-destructive hover:bg-destructive/10"
                  >
                    <X aria-hidden="true" />
                    Reject with feedback
                  </Button>
                </div>
                {detailApplication.status !== "Pending" && (
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">
                    Decisions are only available while an application is in
                    pending review.
                  </p>
                )}
              </div>

              <div className="mt-7 border-t border-border pt-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="font-heading text-lg leading-tight tracking-[-0.01em] text-foreground">
                      Verification badge
                    </h3>
                    <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted-foreground">
                      The verification badge is display metadata only. Granting
                      it never makes an unapproved or suspended doctor
                      bookable, and removing it does not block an approved
                      doctor from offering consultations.
                    </p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold",
                      badgeGranted
                        ? "bg-primary/10 text-primary"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    <ShieldCheck className="size-3.5" aria-hidden="true" />
                    {badgeGranted ? "Badge granted" : "No badge"}
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    variant={badgeGranted ? "outline" : "default"}
                    disabled={actionBusy !== null}
                    onClick={() => setBadgeOpen(true)}
                  >
                    <BadgeCheck aria-hidden="true" />
                    {badgeGranted ? "Remove verification badge" : "Grant verification badge"}
                  </Button>
                  {selected.badge.grantedAt && badgeGranted && (
                    <span className="text-xs text-muted-foreground">
                      Granted{" "}
                      {formatVerificationDateTime(selected.badge.grantedAt)}
                    </span>
                  )}
                  {selected.badge.revokedAt && !badgeGranted && (
                    <span className="text-xs text-muted-foreground">
                      Last removed{" "}
                      {formatVerificationDateTime(selected.badge.revokedAt)}
                    </span>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve this application?</DialogTitle>
            <DialogDescription>
              {selected
                ? `${selected.name}'s application at revision ${detailApplication?.revision ?? 0} will be approved. The doctor becomes eligible to offer consultations while their account is active and not suspended.`
                : "Approve this doctor application?"}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setApproveOpen(false)}
              disabled={actionBusy === "approve"}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                void handleApprove();
              }}
              disabled={actionBusy === "approve"}
              aria-busy={actionBusy === "approve"}
            >
              {actionBusy === "approve" ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  Approving…
                </>
              ) : (
                <>
                  <Check aria-hidden="true" />
                  Approve application
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <form onSubmit={handleReject}>
            <DialogHeader>
              <DialogTitle>Reject this application?</DialogTitle>
              <DialogDescription>
                Feedback is required so the doctor knows what to correct before
                resubmitting a new revision.
              </DialogDescription>
            </DialogHeader>
            <div className="mt-5 space-y-2">
              <label
                htmlFor="rejection-feedback"
                className="block text-sm font-semibold text-foreground"
              >
                Rejection feedback
              </label>
              <textarea
                id="rejection-feedback"
                rows={4}
                minLength={10}
                maxLength={500}
                required
                placeholder="Explain which credential or document needs to be corrected or re-uploaded."
                value={feedback}
                disabled={actionBusy === "reject"}
                onChange={(event) => {
                  setFeedback(event.target.value);
                  setFeedbackError(null);
                }}
                aria-invalid={Boolean(feedbackError)}
                aria-describedby="rejection-feedback-hint"
                className={textareaClassName}
              />
              <p
                id="rejection-feedback-hint"
                className="text-xs leading-5 text-muted-foreground"
              >
                Between 10 and 500 characters. The feedback is shown to the
                doctor in their verification workspace.
              </p>
              {feedbackError && (
                <p role="alert" className="text-sm leading-6 text-destructive">
                  {feedbackError}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRejectOpen(false)}
                disabled={actionBusy === "reject"}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={actionBusy === "reject"}
                aria-busy={actionBusy === "reject"}
              >
                {actionBusy === "reject" ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Rejecting…
                  </>
                ) : (
                  <>
                    <X aria-hidden="true" />
                    Reject application
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={badgeOpen} onOpenChange={setBadgeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {badgeGranted
                ? "Remove verification badge?"
                : "Grant verification badge?"}
            </DialogTitle>
            <DialogDescription>
              {badgeGranted
                ? "The badge will be removed from this doctor's public profile. Their application approval and booking eligibility stay unchanged."
                : "The badge will be displayed on this doctor's profile. It does not approve their application or make them bookable on its own."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setBadgeOpen(false)}
              disabled={actionBusy === "badge"}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                void handleBadgeChange(badgeGranted ? "NotGranted" : "Granted");
              }}
              disabled={actionBusy === "badge"}
              aria-busy={actionBusy === "badge"}
            >
              {actionBusy === "badge" ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : badgeGranted ? (
                "Remove badge"
              ) : (
                "Grant badge"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
