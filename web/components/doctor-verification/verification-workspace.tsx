"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  CircleAlert,
  Download,
  FileText,
  Loader2,
  RefreshCw,
  Save,
  Send,
  Upload,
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
import { Input } from "@/components/ui/input";
import { apiRequest, getApiErrorMessage, getApiErrorField } from "@/lib/api";
import {
  APPLICATION_STATUS_LABELS,
  formatDocumentSize,
  formatVerificationDateTime,
  getDoctorApplicationStatusTone,
  isApplicationAwaitingReview,
  isApplicationEditable,
  isApplicationStale,
  type ConsultationMode,
  type DoctorApplication,
  type DoctorApplicationDetails,
  type LicenseDocument,
} from "@/lib/doctor-verification-types";
import { cn } from "@/lib/utils";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

const MAX_LICENSE_BYTES = 4 * 1024 * 1024;
const ACCEPTED_LICENSE_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);
const APPLICATION_FIELDS = new Set([
  "professionalName",
  "specialtyOrDepartment",
  "medicalLicense",
  "qualifications",
  "experience",
  "clinicAffiliation",
  "city",
  "modes",
]);

const textareaClassName =
  "flex min-h-28 w-full resize-y rounded-xl border border-input bg-background px-3.5 py-3 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm";

function WorkspaceMessage({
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

export function DoctorVerificationWorkspace({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const { user, status } = useAuth();
  const router = useRouter();

  const [application, setApplication] = useState<DoctorApplication | null>(null);
  const [documents, setDocuments] = useState<LicenseDocument[]>([]);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string; active: boolean }>>([]);
  const [departmentsError, setDepartmentsError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [professionalName, setProfessionalName] = useState("");
  const [specialtyOrDepartment, setSpecialtyOrDepartment] = useState("");
  const [medicalLicense, setMedicalLicense] = useState("");
  const [qualificationsText, setQualificationsText] = useState("");
  const [experience, setExperience] = useState("");
  const [clinicAffiliation, setClinicAffiliation] = useState("");
  const [city, setCity] = useState("");
  const [inPerson, setInPerson] = useState(false);
  const [online, setOnline] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const applyDetails = useCallback((next: DoctorApplication | null) => {
    const details = next?.details;
    setProfessionalName(details?.professionalName ?? "");
    setSpecialtyOrDepartment(details?.specialtyOrDepartment ?? "");
    setMedicalLicense(details?.medicalLicense ?? "");
    setQualificationsText((details?.qualifications ?? []).join("\n"));
    setExperience(details?.experience ?? "");
    setClinicAffiliation(details?.clinicAffiliation ?? "");
    setCity(details?.city ?? "");
    const modes = details?.modes ?? [];
    setInPerson(modes.includes("In-Person"));
    setOnline(modes.includes("Online"));
  }, []);

  const fetchWorkspace = useCallback(async () => {
    const [applicationData, documentData, departmentData] = await Promise.all([
      apiRequest<{ application: DoctorApplication | null }>(
        "/api/doctor/application",
      ),
      apiRequest<{ documents: LicenseDocument[] }>(
        "/api/doctor/application/documents",
      ),
      apiRequest<{ departments: Array<{ id: string; name: string; active: boolean }> }>(
        "/api/departments",
      )
        .then((data) => {
          setDepartmentsError(null);
          return data;
        })
        .catch((error: unknown) => {
          setDepartmentsError(getApiErrorMessage(error, "Could not load departments."));
          return { departments: [] as Array<{ id: string; name: string; active: boolean }> };
        }),
    ]);
    return {
      application: applicationData.application,
      documents: documentData.documents,
      departments: departmentData.departments.filter((d) => d.active),
    };
  }, []);

  const refreshWorkspace = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchWorkspace();
      setApplication(data.application);
      setDocuments(data.documents);
      setDepartments(data.departments);
      applyDetails(data.application);
    } catch (error) {
      setLoadError(
        getApiErrorMessage(
          error,
          "We couldn't load your verification workspace. Please try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [fetchWorkspace, applyDetails]);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
      return;
    }

    if (status !== "authenticated" || user?.role !== "DOCTOR") {
      return;
    }

    let cancelled = false;
    fetchWorkspace()
      .then((data) => {
        if (cancelled) {
          return;
        }
        setApplication(data.application);
        setDocuments(data.documents);
        setLoadError(null);
        applyDetails(data.application);
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        setLoadError(
          getApiErrorMessage(
            error,
            "We couldn't load your verification workspace. Please try again.",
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
  }, [status, user, router, fetchWorkspace, applyDetails]);

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!(field in current)) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || submitting) {
      return;
    }

    setFormError(null);
    setFieldErrors({});

    const qualifications = qualificationsText
      .split(/\r?\n/)
      .map((value) => value.trim())
      .filter(Boolean);
    const errors: Record<string, string> = {};
    if (professionalName.trim().length < 2) {
      errors.professionalName =
        "Enter the professional name shown on your license.";
    }
    if (specialtyOrDepartment.trim().length < 2) {
      errors.specialtyOrDepartment = "Select your specialty or department.";
    }
    if (medicalLicense.trim().length < 1) {
      errors.medicalLicense = "Enter your medical license information.";
    }
    if (qualifications.length === 0) {
      errors.qualifications = "Add at least one qualification, one per line.";
    }
    if (experience.trim().length < 10) {
      errors.experience = "Describe your experience in at least 10 characters.";
    }
    if (!inPerson && !online) {
      errors.modes = "Select at least one consultation mode.";
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    const modes: ConsultationMode[] = [];
    if (inPerson) {
      modes.push("In-Person");
    }
    if (online) {
      modes.push("Online");
    }

    const input: DoctorApplicationDetails = {
      professionalName: professionalName.trim(),
      specialtyOrDepartment: specialtyOrDepartment.trim(),
      medicalLicense: medicalLicense.trim(),
      qualifications,
      experience: experience.trim(),
      clinicAffiliation: clinicAffiliation.trim() ? clinicAffiliation.trim() : null,
      city: city.trim() ? city.trim() : null,
      modes,
    };

    setSaving(true);
    try {
      const data = await apiRequest<{ application: DoctorApplication }>(
        "/api/doctor/application",
        {
          method: "PUT",
          body: JSON.stringify(input),
        },
      );
      setApplication(data.application);
      applyDetails(data.application);
      toast.success("Application details saved.");
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't save your application. Please try again.",
      );
      const field = getApiErrorField(error);
      if (field && APPLICATION_FIELDS.has(field)) {
        setFieldErrors({ [field]: message });
      } else {
        setFormError(message);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitApplication() {
    if (submitting) {
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const data = await apiRequest<{ application: DoctorApplication }>(
        "/api/doctor/application/submit",
        { method: "POST" },
      );
      setApplication(data.application);
      applyDetails(data.application);
      setConfirmOpen(false);
      toast.success("Application submitted for review.");
    } catch (error) {
      setConfirmOpen(false);
      const message = getApiErrorMessage(
        error,
        "We couldn't submit your application. Please try again.",
      );
      setFormError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setFileError(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!ACCEPTED_LICENSE_TYPES.has(file.type)) {
      setSelectedFile(null);
      setFileError("Choose a PDF, JPEG, or PNG file.");
      event.target.value = "";
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setFileError("The selected file is empty.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_LICENSE_BYTES) {
      setSelectedFile(null);
      setFileError("License documents must be 4 MB or smaller.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile || uploading) {
      return;
    }

    setUploading(true);
    setFileError(null);
    try {
      const data = await apiRequest<{ document: LicenseDocument }>(
        "/api/doctor/application/documents",
        {
          method: "POST",
          headers: {
            "Content-Type": selectedFile.type,
            "X-File-Name": encodeURIComponent(selectedFile.name),
          },
          body: selectedFile,
        },
      );
      setDocuments((current) => [data.document, ...current]);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      toast.success("License document uploaded.");
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't upload the license document. Please try again.",
      );
      setFileError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  }

  if (status === "loading") {
    return (
      <WorkspaceMessage>
        <span className="inline-flex items-center gap-2.5">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Checking your account…
        </span>
      </WorkspaceMessage>
    );
  }

  if (status === "unauthenticated") {
    return (
      <WorkspaceMessage>
        <span className="inline-flex items-center gap-2.5">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Redirecting you to sign in…
        </span>
      </WorkspaceMessage>
    );
  }

  if (!user || user.role !== "DOCTOR") {
    return (
      <WorkspaceMessage tone="error">
        This verification workspace is available to doctor accounts only.
      </WorkspaceMessage>
    );
  }

  if (loading) {
    return (
      <WorkspaceMessage>
        <span className="inline-flex items-center gap-2.5">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Loading your verification workspace…
        </span>
      </WorkspaceMessage>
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
            void refreshWorkspace();
          }}
        >
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  const editable = isApplicationEditable(application);
  const awaitingReview = isApplicationAwaitingReview(application);
  const stale = isApplicationStale(application);
  const statusLabel = application
    ? application.status === "Pending" && application.submittedAt === null
      ? "Draft saved"
      : APPLICATION_STATUS_LABELS[application.status]
    : "Not started";
  const statusTone = application
    ? application.status === "Pending" && application.submittedAt === null
      ? "bg-muted text-muted-foreground"
      : getDoctorApplicationStatusTone(application.status)
    : "bg-muted text-muted-foreground";
  const submitLabel = stale
    ? "Resubmit for review"
    : application?.submittedAt
      ? "Submit latest edits"
      : "Submit for review";

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="verification-status-title"
        className={`rounded-[2rem] border p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 0) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              Verification status
            </p>
            <h2
              id="verification-status-title"
              className="mt-2 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
            >
              Application overview
            </h2>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold",
              statusTone,
            )}
          >
            {application?.status === "Approved" && (
              <BadgeCheck className="size-3.5" aria-hidden="true" />
            )}
            {statusLabel}
          </span>
        </div>

        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-muted-foreground">Revision</dt>
            <dd className="mt-1 font-semibold text-foreground">
              {application ? `Revision ${application.revision}` : "No revision yet"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Last submitted</dt>
            <dd className="mt-1 font-semibold text-foreground">
              {formatVerificationDateTime(application?.submittedAt ?? null)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Last reviewed</dt>
            <dd className="mt-1 font-semibold text-foreground">
              {formatVerificationDateTime(application?.reviewedAt ?? null)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-muted-foreground">Application ID</dt>
            <dd className="mt-1 truncate font-mono text-xs text-foreground">
              {application?.applicationId ?? "Created on first save"}
            </dd>
          </div>
        </dl>

        {application?.status === "Rejected" && application.rejectionFeedback && (
          <div
            role="alert"
            className="mt-5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
          >
            <p className="font-semibold">Reviewer feedback</p>
            <p className="mt-1">{application.rejectionFeedback}</p>
            <p className="mt-2 text-xs leading-5">
              Update your details and submit again so the admin team can review
              the latest revision.
            </p>
          </div>
        )}

        {stale && (
          <div
            role="status"
            className="mt-5 flex gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm leading-6 text-amber-800 dark:text-amber-200"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>
              You have edited this application since it was last submitted.
              Resubmit it so reviewers see your latest revision.
            </p>
          </div>
        )}

        {awaitingReview && (
          <p className="mt-5 text-sm leading-6 text-muted-foreground">
            Your submitted application is in the admin review queue. You can
            still edit your details and resubmit before a decision is made.
          </p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-start">
        <section
          aria-labelledby="application-details-title"
          className={`rounded-[2rem] border p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 1) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}
        >
          <div className="border-b border-border pb-5">
            <h2
              id="application-details-title"
              className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
            >
              Application details
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              Share your professional credentials, qualifications, and
              consultation details. Saving stores a draft that you can submit
              when ready.
            </p>
          </div>

          {!editable && (
            <p
              role="status"
              className="mt-5 rounded-2xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm leading-6 text-primary"
            >
              Your application is approved. Contact an administrator if your
              credentialed details need to change.
            </p>
          )}

          <form onSubmit={handleSave} className="mt-6 space-y-5">
            {formError && (
              <div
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

            <div className="space-y-2">
              <label
                htmlFor="professional-name"
                className="block text-sm font-semibold text-foreground"
              >
                Professional name
              </label>
              <Input
                id="professional-name"
                name="professionalName"
                type="text"
                autoComplete="name"
                placeholder="Name as it appears on your medical license"
                required
                minLength={2}
                maxLength={100}
                value={professionalName}
                disabled={!editable}
                onChange={(event) => {
                  setProfessionalName(event.target.value);
                  setFormError(null);
                  clearFieldError("professionalName");
                }}
                aria-invalid={Boolean(fieldErrors.professionalName)}
              />
              {fieldErrors.professionalName && (
                <p className="text-sm leading-6 text-destructive">
                  {fieldErrors.professionalName}
                </p>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="specialty-department"
                  className="block text-sm font-semibold text-foreground"
                >
                  Specialty or department
                </label>
                <select
                  id="specialty-department"
                  name="specialtyOrDepartment"
                  required
                  value={specialtyOrDepartment}
                  disabled={!editable}
                  onChange={(event) => {
                    setSpecialtyOrDepartment(event.target.value);
                    setFormError(null);
                    clearFieldError("specialtyOrDepartment");
                  }}
                  aria-invalid={Boolean(fieldErrors.specialtyOrDepartment)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                >
                  <option value="">Select a department</option>
                  {specialtyOrDepartment &&
                  !departments.some((d) => d.name.toLowerCase() === specialtyOrDepartment.trim().toLowerCase()) ? (
                    <option value={specialtyOrDepartment}>{specialtyOrDepartment} (current value)</option>
                  ) : null}
                  {departments.map((department) => (
                    <option key={department.id} value={department.name}>
                      {department.name}
                    </option>
                  ))}
                </select>
                {departmentsError ? (
                  <p className="text-sm leading-6 text-muted-foreground">{departmentsError}</p>
                ) : null}
                {fieldErrors.specialtyOrDepartment && (
                  <p className="text-sm leading-6 text-destructive">
                    {fieldErrors.specialtyOrDepartment}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="medical-license"
                  className="block text-sm font-semibold text-foreground"
                >
                  Medical license information
                </label>
                <Input
                  id="medical-license"
                  name="medicalLicense"
                  type="text"
                  placeholder="License number and issuing authority"
                  required
                  maxLength={200}
                  value={medicalLicense}
                  disabled={!editable}
                  onChange={(event) => {
                    setMedicalLicense(event.target.value);
                    setFormError(null);
                    clearFieldError("medicalLicense");
                  }}
                  aria-invalid={Boolean(fieldErrors.medicalLicense)}
                />
                {fieldErrors.medicalLicense && (
                  <p className="text-sm leading-6 text-destructive">
                    {fieldErrors.medicalLicense}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="qualifications"
                className="block text-sm font-semibold text-foreground"
              >
                Qualifications
              </label>
              <textarea
                id="qualifications"
                name="qualifications"
                rows={3}
                placeholder={"One qualification per line, e.g. MBBS\nMD Cardiology"}
                value={qualificationsText}
                disabled={!editable}
                onChange={(event) => {
                  setQualificationsText(event.target.value);
                  setFormError(null);
                  clearFieldError("qualifications");
                }}
                aria-invalid={Boolean(fieldErrors.qualifications)}
                aria-describedby="qualifications-hint"
                className={textareaClassName}
              />
              <p
                id="qualifications-hint"
                className="text-xs leading-5 text-muted-foreground"
              >
                List at least one degree, board certification, or fellowship,
                one per line.
              </p>
              {fieldErrors.qualifications && (
                <p className="text-sm leading-6 text-destructive">
                  {fieldErrors.qualifications}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="experience"
                className="block text-sm font-semibold text-foreground"
              >
                Relevant experience
              </label>
              <textarea
                id="experience"
                name="experience"
                rows={4}
                maxLength={1000}
                placeholder="Describe your clinical experience, settings, and years of practice."
                value={experience}
                disabled={!editable}
                onChange={(event) => {
                  setExperience(event.target.value);
                  setFormError(null);
                  clearFieldError("experience");
                }}
                aria-invalid={Boolean(fieldErrors.experience)}
                className={textareaClassName}
              />
              {fieldErrors.experience && (
                <p className="text-sm leading-6 text-destructive">
                  {fieldErrors.experience}
                </p>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="clinic-affiliation"
                  className="block text-sm font-semibold text-foreground"
                >
                  Clinic affiliation{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </label>
                <Input
                  id="clinic-affiliation"
                  name="clinicAffiliation"
                  type="text"
                  placeholder="Hospital or clinic name"
                  maxLength={100}
                  value={clinicAffiliation}
                  disabled={!editable}
                  onChange={(event) => {
                    setClinicAffiliation(event.target.value);
                    setFormError(null);
                    clearFieldError("clinicAffiliation");
                  }}
                  aria-invalid={Boolean(fieldErrors.clinicAffiliation)}
                />
                {fieldErrors.clinicAffiliation && (
                  <p className="text-sm leading-6 text-destructive">
                    {fieldErrors.clinicAffiliation}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="city"
                  className="block text-sm font-semibold text-foreground"
                >
                  City{" "}
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </label>
                <Input
                  id="city"
                  name="city"
                  type="text"
                  placeholder="e.g. Dhaka"
                  maxLength={100}
                  value={city}
                  disabled={!editable}
                  onChange={(event) => {
                    setCity(event.target.value);
                    setFormError(null);
                    clearFieldError("city");
                  }}
                  aria-invalid={Boolean(fieldErrors.city)}
                />
                {fieldErrors.city && (
                  <p className="text-sm leading-6 text-destructive">
                    {fieldErrors.city}
                  </p>
                )}
              </div>
            </div>

            <fieldset aria-describedby={fieldErrors.modes ? "modes-error" : undefined}>
              <legend className="text-sm font-semibold text-foreground">
                Consultation modes
              </legend>
              <div className="mt-2.5 flex flex-wrap gap-5">
                <label className="inline-flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={inPerson}
                    disabled={!editable}
                    onChange={(event) => {
                      setInPerson(event.target.checked);
                      setFormError(null);
                      clearFieldError("modes");
                    }}
                    className="size-4 rounded border-input accent-[var(--primary)]"
                  />
                  In-Person
                </label>
                <label className="inline-flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={online}
                    disabled={!editable}
                    onChange={(event) => {
                      setOnline(event.target.checked);
                      setFormError(null);
                      clearFieldError("modes");
                    }}
                    className="size-4 rounded border-input accent-[var(--primary)]"
                  />
                  Online
                </label>
              </div>
              {fieldErrors.modes && (
                <p
                  id="modes-error"
                  className="mt-1.5 text-sm leading-6 text-destructive"
                >
                  {fieldErrors.modes}
                </p>
              )}
            </fieldset>

            <div className="flex flex-wrap gap-3 border-t border-border pt-5">
              <Button
                type="submit"
                disabled={!editable || saving || submitting}
                aria-busy={saving}
              >
                {saving ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save aria-hidden="true" />
                    Save details
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!application || !editable || saving || submitting}
                onClick={() => setConfirmOpen(true)}
              >
                <Send aria-hidden="true" />
                {submitLabel}
              </Button>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              Saving stores your latest edits. Submitting places your latest
              revision into the admin review queue, and any earlier submission
              becomes stale until it is refreshed.
            </p>
          </form>
        </section>

        <section
          aria-labelledby="license-documents-title"
          className={`rounded-[2rem] border p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 2) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}
        >
          <div className="border-b border-border pb-5">
            <h2
              id="license-documents-title"
              className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
            >
              License documents
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              Upload PDF, JPEG, or PNG copies of your license or certificates up
              to 4 MB each. Documents are stored privately and can only be
              downloaded by you and authorized admin reviewers.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            {documents.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                No license documents uploaded yet.
              </p>
            ) : (
              <ul className="space-y-3">
                {documents.map((document) => (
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
                          {formatVerificationDateTime(document.uploadedAt)}
                        </p>
                      </div>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <a
                        href={`/api/doctor/application/documents/${document._id}`}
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

          <div className="mt-6 space-y-3 border-t border-border pt-5">
            {!application && (
              <p
                role="status"
                className="rounded-2xl border border-border bg-muted/50 px-4 py-3 text-sm leading-6 text-muted-foreground"
              >
                Save your application details first, then upload your license
                documents.
              </p>
            )}
            <div className="space-y-2">
              <label
                htmlFor="license-document-input"
                className="block text-sm font-semibold text-foreground"
              >
                Choose document
              </label>
              <input
                ref={fileInputRef}
                id="license-document-input"
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={handleFileChange}
                disabled={uploading || !application}
                aria-invalid={Boolean(fileError)}
                aria-describedby={
                  fileError
                    ? "license-document-error license-document-hint"
                    : "license-document-hint"
                }
                className="block w-full cursor-pointer rounded-xl border border-input bg-background px-3 py-2 text-sm text-muted-foreground transition-[border-color,box-shadow] file:mr-3 file:rounded-full file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary hover:file:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
              />
              <p
                id="license-document-hint"
                className="text-xs leading-5 text-muted-foreground"
              >
                {selectedFile
                  ? `Selected: ${selectedFile.name} (${formatDocumentSize(selectedFile.size)})`
                  : "Accepted formats: PDF, JPEG, PNG. Maximum size: 4 MB."}
              </p>
              {fileError && (
                <p
                  id="license-document-error"
                  role="alert"
                  className="text-sm leading-6 text-destructive"
                >
                  {fileError}
                </p>
              )}
            </div>

            <Button
              type="button"
              onClick={() => {
                void handleUpload();
              }}
              disabled={!selectedFile || uploading || !application}
              aria-busy={uploading}
            >
              {uploading ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  Uploading…
                </>
              ) : (
                <>
                  <Upload aria-hidden="true" />
                  Upload document
                </>
              )}
            </Button>
          </div>
        </section>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit application for review?</DialogTitle>
            <DialogDescription>
              Your latest saved revision will enter the admin review queue.
              Reviewers will check your credentials and uploaded license
              documents before approving or rejecting the application. You can
              still edit and resubmit while it is pending.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={submitting}
            >
              Keep editing
            </Button>
            <Button
              type="button"
              onClick={() => {
                void handleSubmitApplication();
              }}
              disabled={submitting}
              aria-busy={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" aria-hidden="true" />
                  Submitting…
                </>
              ) : (
                <>
                  <Send aria-hidden="true" />
                  Submit application
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
