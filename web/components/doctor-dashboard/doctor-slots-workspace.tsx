"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  BadgeCheck,
  CalendarClock,
  CircleAlert,
  Clock,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Video,
} from "lucide-react";
import { toast } from "@/lib/toast";

import { SlotFormFields } from "@/components/doctor-dashboard/slot-form-fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiRequest, getApiErrorMessage, getApiErrorField } from "@/lib/api";
import type {
  ConsultationMode,
  DoctorApplication,
} from "@/lib/doctor-verification-types";
import {
  buildSlotWriteInput,
  describeSlotClinic,
  formatBdtFromMinor,
  formatFeeInputFromMinor,
  formatSlotDateLabel,
  formatSlotDateTime,
  formatSlotTimeRange,
  getSlotStatusTone,
  SLOT_STATUS_LABELS,
  type Slot,
  type SlotFormValues,
} from "@/lib/slot-types";
import { cn } from "@/lib/utils";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

const SLOT_API_FIELDS = new Set([
  "date",
  "startTime",
  "endTime",
  "feeMinor",
  "mode",
]);

const SLOT_FORM_ERROR_KEYS: Record<keyof SlotFormValues, string> = {
  date: "date",
  startTime: "startTime",
  endTime: "endTime",
  fee: "feeMinor",
  mode: "mode",
};

function getDefaultMode(application: DoctorApplication): ConsultationMode {
  const { clinicAffiliation, modes } = application.details;
  const selectable = modes.filter(
    (mode) => mode !== "In-Person" || Boolean(clinicAffiliation),
  );

  if (selectable.includes("Online")) {
    return "Online";
  }

  return selectable[0] ?? modes[0] ?? "Online";
}

function createEmptySlotForm(application: DoctorApplication): SlotFormValues {
  return {
    date: "",
    startTime: "",
    endTime: "",
    fee: "",
    mode: getDefaultMode(application),
  };
}

function sortSlots(slots: Slot[]): Slot[] {
  return [...slots].sort((left, right) => {
    const timeDifference =
      new Date(left.startAt).getTime() - new Date(right.startAt).getTime();
    if (timeDifference !== 0) {
      return timeDifference;
    }
    return left.id.localeCompare(right.id);
  });
}

function clearFormFieldErrors(
  current: Record<string, string>,
  patch: Partial<SlotFormValues>,
): Record<string, string> {
  let changed = false;
  const next = { ...current };

  for (const key of Object.keys(patch) as Array<keyof SlotFormValues>) {
    const errorKey = SLOT_FORM_ERROR_KEYS[key];
    if (errorKey in next) {
      delete next[errorKey];
      changed = true;
    }
  }

  return changed ? next : current;
}

function hasSlotStarted(slot: Slot, now: number): boolean {
  const start = new Date(slot.startAt).getTime();
  return Number.isNaN(start) || start <= now;
}

export function DoctorSlotsWorkspace({
  application,
  tone = "a",
}: {
  application: DoctorApplication;
  tone?: DashboardSectionTone;
}) {
  const {
    clinicAffiliation,
    modes,
    professionalName,
    specialtyOrDepartment,
    city,
  } = application.details;

  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [createValues, setCreateValues] = useState<SlotFormValues>(() =>
    createEmptySlotForm(application),
  );
  const [createErrors, setCreateErrors] = useState<Record<string, string>>({});
  const [createFormError, setCreateFormError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [editTarget, setEditTarget] = useState<Slot | null>(null);
  const [editValues, setEditValues] = useState<SlotFormValues | null>(null);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [editFormError, setEditFormError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Slot | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());

  const fetchSlots = useCallback(async () => {
    const data = await apiRequest<{ slots: Slot[] }>("/api/slots");
    return data.slots;
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchSlots()
      .then((nextSlots) => {
        if (cancelled) {
          return;
        }
        setSlots(sortSlots(nextSlots));
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        setLoadError(
          getApiErrorMessage(
            error,
            "We couldn't load your availability slots. Please try again.",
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
  }, [fetchSlots]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 60_000);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  async function reloadSlots() {
    setLoading(true);
    setLoadError(null);
    try {
      const nextSlots = await fetchSlots();
      setSlots(sortSlots(nextSlots));
    } catch (error) {
      setLoadError(
        getApiErrorMessage(
          error,
          "We couldn't load your availability slots. Please try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function refreshSlots() {
    if (refreshing) {
      return;
    }

    setRefreshing(true);
    try {
      const nextSlots = await fetchSlots();
      setSlots(sortSlots(nextSlots));
      setLoadError(null);
      toast.success("Availability refreshed.");
    } catch (error) {
      toast.error(
        getApiErrorMessage(
          error,
          "We couldn't refresh your availability slots. Please try again.",
        ),
      );
    } finally {
      setRefreshing(false);
    }
  }

  function handleCreateChange(patch: Partial<SlotFormValues>) {
    setCreateValues((current) => ({ ...current, ...patch }));
    setCreateFormError(null);
    setCreateErrors((current) => clearFormFieldErrors(current, patch));
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) {
      return;
    }

    setCreateFormError(null);

    const { input, errors } = buildSlotWriteInput(
      createValues,
      modes,
      clinicAffiliation,
    );
    if (!input) {
      setCreateErrors(errors);
      return;
    }

    setCreateErrors({});
    setCreating(true);
    try {
      const data = await apiRequest<{ slot: Slot }>("/api/slots", {
        method: "POST",
        body: JSON.stringify(input),
      });
      setSlots((current) => sortSlots([...current, data.slot]));
      setCreateValues(createEmptySlotForm(application));
      setCreateErrors({});
      toast.success("Slot created.");
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't create this slot. Please try again.",
      );
      const field = getApiErrorField(error);
      if (field && SLOT_API_FIELDS.has(field)) {
        setCreateErrors({ [field]: message });
      } else {
        setCreateFormError(message);
        toast.error(message);
      }
    } finally {
      setCreating(false);
    }
  }

  function openEditDialog(slot: Slot) {
    setEditTarget(slot);
    setEditValues({
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      fee: formatFeeInputFromMinor(slot.feeMinor),
      mode: slot.mode,
    });
    setEditErrors({});
    setEditFormError(null);
  }

  function closeEditDialog() {
    if (savingEdit) {
      return;
    }
    setEditTarget(null);
    setEditValues(null);
    setEditErrors({});
    setEditFormError(null);
  }

  function handleEditChange(patch: Partial<SlotFormValues>) {
    setEditValues((current) => (current ? { ...current, ...patch } : current));
    setEditFormError(null);
    setEditErrors((current) => clearFormFieldErrors(current, patch));
  }

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTarget || !editValues || savingEdit) {
      return;
    }

    setEditFormError(null);

    const { input, errors } = buildSlotWriteInput(
      editValues,
      modes,
      clinicAffiliation,
    );
    if (!input) {
      setEditErrors(errors);
      return;
    }

    setEditErrors({});
    setSavingEdit(true);
    const slotId = editTarget.id;
    try {
      const data = await apiRequest<{ slot: Slot }>(`/api/slots/${slotId}`, {
        method: "PATCH",
        body: JSON.stringify(input),
      });
      setSlots((current) =>
        sortSlots(
          current.map((slot) => (slot.id === data.slot.id ? data.slot : slot)),
        ),
      );
      setEditTarget(null);
      setEditValues(null);
      setEditErrors({});
      setEditFormError(null);
      toast.success("Slot updated.");
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't update this slot. Please try again.",
      );
      const field = getApiErrorField(error);
      if (field && SLOT_API_FIELDS.has(field)) {
        setEditErrors({ [field]: message });
      } else {
        setEditFormError(message);
        toast.error(message);
      }
    } finally {
      setSavingEdit(false);
    }
  }

  function openDeleteDialog(slot: Slot) {
    setDeleteError(null);
    setDeleteTarget(slot);
  }

  function closeDeleteDialog() {
    if (deleting) {
      return;
    }
    setDeleteTarget(null);
    setDeleteError(null);
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) {
      return;
    }

    setDeleteError(null);
    setDeleting(true);
    const slotId = deleteTarget.id;
    try {
      await apiRequest<{ success: boolean }>(`/api/slots/${slotId}`, {
        method: "DELETE",
      });
      setSlots((current) => current.filter((slot) => slot.id !== slotId));
      setDeleteTarget(null);
      setDeleteError(null);
      toast.success("Slot deleted.");
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't delete this slot. Please try again.",
      );
      setDeleteError(message);
      toast.error(message);
    } finally {
      setDeleting(false);
    }
  }

  const availableCount = slots.filter(
    (slot) => slot.status === "available",
  ).length;
  const heldCount = slots.filter((slot) => slot.status === "held").length;
  const bookedCount = slots.filter((slot) => slot.status === "booked").length;
  const summaryText = loading
    ? "Loading…"
    : loadError
      ? "Unavailable"
      : `${availableCount} available · ${heldCount} held · ${bookedCount} booked`;

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="doctor-schedule-overview-title"
        className={`rounded-[2rem] border p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 0) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              Approved doctor profile
            </p>
            <h2
              id="doctor-schedule-overview-title"
              className="mt-2 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
            >
              {professionalName}
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              {specialtyOrDepartment}
              {city ? ` · ${city}` : ""}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
            <BadgeCheck className="size-3.5" aria-hidden="true" />
            Approved application
          </span>
        </div>

        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground">Clinic affiliation</dt>
            <dd className="mt-1 font-semibold leading-6 text-foreground">
              {clinicAffiliation ??
                "No clinic affiliation configured on your approved profile."}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Enabled modes</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {modes.map((mode) => (
                <span
                  key={mode}
                  className="inline-flex items-center rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground"
                >
                  {mode}
                </span>
              ))}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Slot statuses</dt>
            <dd className="mt-1 font-semibold leading-6 text-foreground">
              {summaryText}
            </dd>
          </div>
        </dl>

        <p className="mt-5 border-t border-border pt-5 text-sm leading-6 text-muted-foreground">
          Clinic affiliation, consultation modes, and doctor details come from
          your approved profile and signed-in account.
        </p>

        {!clinicAffiliation && (
          <p
            role="status"
            className="mt-4 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm leading-6 text-amber-800 dark:text-amber-200"
          >
            Your approved profile has no clinic affiliation. You can still
            create Online slots, while In-Person slots require a clinic
            affiliation.
          </p>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-start">
        <section
          aria-labelledby="create-slot-title"
          className={`rounded-[2rem] border p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 1) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}
        >
          <div className="border-b border-border pb-5">
            <h2
              id="create-slot-title"
              className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
            >
              Add an availability slot
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              Publish a future consultation time in Asia/Dhaka. Each slot is
              checked against your existing schedule so overlapping times
              cannot be created, even from another session.
            </p>
          </div>

          <form
            onSubmit={handleCreate}
            noValidate
            className="mt-6 space-y-5"
          >
            {createFormError && (
              <div
                role="alert"
                className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
              >
                <CircleAlert
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <p>{createFormError}</p>
              </div>
            )}

            <SlotFormFields
              idPrefix="create-slot"
              values={createValues}
              errors={createErrors}
              allowedModes={modes}
              clinicAffiliation={clinicAffiliation}
              disabled={creating}
              onChange={handleCreateChange}
            />

            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-5">
              <Button type="submit" disabled={creating} aria-busy={creating}>
                {creating ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Creating slot…
                  </>
                ) : (
                  <>
                    <Plus aria-hidden="true" />
                    Create slot
                  </>
                )}
              </Button>
              <p className="text-xs leading-5 text-muted-foreground">
                Consultations are paid in BDT; 1 BDT equals 100 poisha.
              </p>
            </div>
          </form>
        </section>

        <section
          aria-labelledby="my-slots-title"
          className={`rounded-[2rem] border p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 2) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
            <div>
              <h2
                id="my-slots-title"
                className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
              >
                Your availability
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                Only available slots without an active hold or appointment can
                be edited or removed.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void refreshSlots();
              }}
              disabled={refreshing || loading}
              aria-busy={refreshing}
            >
              <RefreshCw
                className={cn(refreshing && "animate-spin")}
                aria-hidden="true"
              />
              Refresh
            </Button>
          </div>

          <div className="mt-6">
            {loading ? (
              <div
                role="status"
                className="flex items-center justify-center gap-2.5 rounded-2xl border border-border bg-background/60 px-4 py-10 text-sm text-muted-foreground"
              >
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Loading your availability slots…
              </div>
            ) : loadError ? (
              <div
                role="alert"
                className="rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-6 text-center text-sm leading-6 text-destructive"
              >
                <p>{loadError}</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4 bg-background/70"
                  onClick={() => {
                    void reloadSlots();
                  }}
                >
                  <RefreshCw aria-hidden="true" />
                  Try again
                </Button>
              </div>
            ) : slots.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center">
                <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-accent/70 text-primary">
                  <CalendarClock className="size-5" aria-hidden="true" />
                </span>
                <p className="mt-4 text-sm font-semibold text-foreground">
                  No availability slots yet
                </p>
                <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-muted-foreground">
                  Create your first slot with the form to let patients see when
                  you are available for In-Person or Online consultations.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {slots.map((slot) => {
                  const started = hasSlotStarted(slot, now);
                  return (
                    <li
                      key={slot.id}
                      className="rounded-2xl border border-border bg-background/60 p-4 sm:p-5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-foreground">
                              {formatSlotDateLabel(slot.date)}
                            </p>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
                                getSlotStatusTone(slot.status),
                              )}
                            >
                              {SLOT_STATUS_LABELS[slot.status]}
                            </span>
                            {slot.status === "available" && started && (
                              <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
                                Past or started
                              </span>
                            )}
                          </div>

                          <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                              <Clock
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              {formatSlotTimeRange(
                                slot.startTime,
                                slot.endTime,
                              )}{" "}
                              (Dhaka)
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              {slot.mode === "Online" ? (
                                <Video
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              ) : (
                                <MapPin
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              {slot.mode}
                            </span>
                          </p>

                          <p className="mt-2 text-sm leading-6 text-muted-foreground">
                            Clinic:{" "}
                            {describeSlotClinic(
                              slot.clinicAffiliation,
                              slot.mode,
                            )}
                          </p>

                          {slot.status === "held" && (
                            <p className="mt-1 text-xs leading-5 text-amber-800 dark:text-amber-300">
                              {slot.holdExpiresAt
                                ? `Held for checkout until ${formatSlotDateTime(slot.holdExpiresAt)}.`
                                : "Held for checkout."}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
                          <p className="font-heading text-xl leading-none tracking-[-0.02em] text-foreground">
                            {formatBdtFromMinor(slot.feeMinor)}
                          </p>
                          {slot.status === "available" ? (
                            <div className="flex flex-wrap gap-2 sm:justify-end">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={started}
                                title={
                                  started
                                    ? "Slots that have already started cannot be rescheduled."
                                    : undefined
                                }
                                onClick={() => openEditDialog(slot)}
                              >
                                <Pencil aria-hidden="true" />
                                Edit
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="border-destructive/30 text-destructive hover:bg-destructive/10"
                                onClick={() => openDeleteDialog(slot)}
                              >
                                <Trash2 aria-hidden="true" />
                                Delete
                              </Button>
                            </div>
                          ) : (
                            <p className="max-w-[13rem] text-xs leading-5 text-muted-foreground sm:text-right">
                              {slot.status === "held"
                                ? "Locked while a patient completes checkout."
                                : "Locked because an appointment is booked on this slot."}
                            </p>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      <Dialog
        open={editTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            closeEditDialog();
          }
        }}
      >
        <DialogContent>
          {editTarget && editValues && (
            <form onSubmit={handleEditSubmit} noValidate className="space-y-5">
              <DialogHeader>
                <DialogTitle>Edit availability slot</DialogTitle>
                <DialogDescription>
                  Update the date, time, fee, or mode. Changes are checked
                  against your other slots to prevent overlaps.
                </DialogDescription>
              </DialogHeader>

              {editFormError && (
                <div
                  role="alert"
                  className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
                >
                  <CircleAlert
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>{editFormError}</p>
                </div>
              )}

              <SlotFormFields
                idPrefix="edit-slot"
                values={editValues}
                errors={editErrors}
                allowedModes={modes}
                clinicAffiliation={clinicAffiliation}
                disabled={savingEdit}
                onChange={handleEditChange}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeEditDialog}
                  disabled={savingEdit}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={savingEdit} aria-busy={savingEdit}>
                  {savingEdit ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <Pencil aria-hidden="true" />
                      Save changes
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            closeDeleteDialog();
          }
        }}
      >
        <DialogContent>
          {deleteTarget && (
            <>
              <DialogHeader>
                <DialogTitle>Delete this slot?</DialogTitle>
                <DialogDescription>
                  {formatSlotDateLabel(deleteTarget.date)} ·{" "}
                  {formatSlotTimeRange(
                    deleteTarget.startTime,
                    deleteTarget.endTime,
                  )}{" "}
                  (Dhaka), {formatBdtFromMinor(deleteTarget.feeMinor)}. Removing
                  this slot cannot be undone.
                </DialogDescription>
              </DialogHeader>

              {deleteError && (
                <div
                  role="alert"
                  className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
                >
                  <CircleAlert
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <p>{deleteError}</p>
                </div>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeDeleteDialog}
                  disabled={deleting}
                >
                  Keep slot
                </Button>
                <Button
                  type="button"
                  className="bg-destructive text-destructive-foreground shadow-destructive/20 hover:bg-destructive/90"
                  onClick={() => {
                    void handleDelete();
                  }}
                  disabled={deleting}
                  aria-busy={deleting}
                >
                  {deleting ? (
                    <>
                      <Loader2 className="animate-spin" aria-hidden="true" />
                      Deleting…
                    </>
                  ) : (
                    <>
                      <Trash2 aria-hidden="true" />
                      Delete slot
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
