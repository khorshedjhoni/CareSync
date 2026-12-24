"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  CalendarClock,
  CalendarPlus,
  Clock,
  Loader2,
  MapPin,
  RefreshCw,
  Video,
} from "lucide-react";

import { BookingDialog } from "@/components/doctors/booking-dialog";
import { Button } from "@/components/ui/button";
import { ApiError, apiRequest, getApiErrorMessage } from "@/lib/api";
import {
  describeSlotClinic,
  formatBdtFromMinor,
  formatSlotDateLabel,
  formatSlotTimeRange,
  type PublicDoctorAvailability,
  type PublicSlot,
} from "@/lib/slot-types";

type AvailabilityError = {
  message: string;
  unavailable: boolean;
};

function classifyAvailabilityError(error: unknown): AvailabilityError {
  if (error instanceof ApiError && error.status === 404) {
    return {
      message:
        "This doctor's availability could not be found. The profile may not be approved, active, or available for booking.",
      unavailable: true,
    };
  }

  if (error instanceof ApiError && error.status === 400) {
    return {
      message: "This doctor link is not valid.",
      unavailable: true,
    };
  }

  return {
    message: getApiErrorMessage(
      error,
      "We couldn't load this doctor's availability. Please try again.",
    ),
    unavailable: false,
  };
}

function groupSlotsByDate(
  slots: PublicSlot[],
): Array<{ date: string; slots: PublicSlot[] }> {
  const grouped = new Map<string, PublicSlot[]>();

  for (const slot of slots) {
    const existing = grouped.get(slot.date);
    if (existing) {
      existing.push(slot);
    } else {
      grouped.set(slot.date, [slot]);
    }
  }

  return Array.from(grouped, ([date, items]) => ({ date, slots: items }));
}

export function PublicDoctorAvailability({ doctorId }: { doctorId: string }) {
  const [availability, setAvailability] =
    useState<PublicDoctorAvailability | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AvailabilityError | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<PublicSlot | null>(null);

  const fetchAvailability = useCallback(async () => {
    return apiRequest<PublicDoctorAvailability>(
      `/api/doctors/${encodeURIComponent(doctorId)}/slots`,
    );
  }, [doctorId]);

  useEffect(() => {
    let cancelled = false;

    fetchAvailability()
      .then((data) => {
        if (cancelled) {
          return;
        }
        setAvailability(data);
        setError(null);
      })
      .catch((caught: unknown) => {
        if (cancelled) {
          return;
        }
        setError(classifyAvailabilityError(caught));
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fetchAvailability]);

  async function handleRetry() {
    setLoading(true);
    setError(null);
    try {
      setAvailability(await fetchAvailability());
      setError(null);
    } catch (caught) {
      setError(classifyAvailabilityError(caught));
    } finally {
      setLoading(false);
    }
  }

  async function refreshAvailability() {
    try {
      setAvailability(await fetchAvailability());
      setError(null);
    } catch (caught) {
      setError(classifyAvailabilityError(caught));
    }
  }

  if (loading) {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-12 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading doctor availability…
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-[2rem] border border-destructive/25 bg-destructive/10 px-6 py-8 text-center text-sm leading-6 text-destructive"
      >
        <p className="mx-auto max-w-lg">{error.message}</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {!error.unavailable && (
            <Button
              type="button"
              variant="outline"
              className="bg-background/70"
              onClick={() => {
                void handleRetry();
              }}
            >
              <RefreshCw aria-hidden="true" />
              Try again
            </Button>
          )}
          <Button asChild variant="outline" className="bg-background/70">
            <Link href="/">Back to home</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!availability) {
    return (
      <div
        role="alert"
        className="rounded-[2rem] border border-destructive/25 bg-destructive/10 px-6 py-8 text-center text-sm leading-6 text-destructive"
      >
        We couldn&apos;t load this doctor&apos;s availability. Please try again.
      </div>
    );
  }

  const { doctor, slots } = availability;
  const groups = groupSlotsByDate(slots);

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="public-doctor-profile-title"
        className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              Doctor profile and availability
            </p>
            <h2
              id="public-doctor-profile-title"
              className="mt-2 font-heading text-3xl leading-tight tracking-[-0.025em] text-foreground"
            >
              {doctor.professionalName}
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              {doctor.specialtyOrDepartment}
              {doctor.city ? ` · ${doctor.city}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
              <BadgeCheck className="size-3.5" aria-hidden="true" />
              Approved for booking
            </span>
            {doctor.badgeStatus === "Granted" && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground">
                <BadgeCheck className="size-3.5" aria-hidden="true" />
                Verification badge granted
              </span>
            )}
            {doctor.demo ? (
              <span className="inline-flex items-center rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                Demo data
              </span>
            ) : null}
          </div>
        </div>

        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Specialty or department</dt>
            <dd className="mt-1 font-semibold leading-6 text-foreground">
              {doctor.specialtyOrDepartment}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">City</dt>
            <dd className="mt-1 font-semibold leading-6 text-foreground">
              {doctor.city ?? "Not specified"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Clinic affiliation</dt>
            <dd className="mt-1 font-semibold leading-6 text-foreground">
              {doctor.clinicAffiliation ??
                "No clinic affiliation listed on this approved profile."}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Consultation modes</dt>
            <dd className="mt-1 flex flex-wrap gap-1.5">
              {doctor.modes.map((mode) => (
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
            <dt className="text-muted-foreground">Verification badge</dt>
            <dd className="mt-1 font-semibold leading-6 text-foreground">
              {doctor.badgeStatus === "Granted" ? "Granted" : "Not granted"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Profile name</dt>
            <dd className="mt-1 font-semibold leading-6 text-foreground">
              {doctor.name}
            </dd>
          </div>
        </dl>

        <p className="mt-5 border-t border-border pt-5 text-sm leading-6 text-muted-foreground">
          The verification badge is display metadata only. Booking eligibility
          depends on an approved application, an active non-suspended account,
          and published future availability.
        </p>
      </section>

      <section
        aria-labelledby="public-doctor-slots-title"
        className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
          <div>
            <h2
              id="public-doctor-slots-title"
              className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
            >
              Available appointment slots
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              Future slots currently open for booking. All times are shown in
              Asia/Dhaka (UTC+06:00).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
            <CalendarClock className="size-3.5" aria-hidden="true" />
            {slots.length} open {slots.length === 1 ? "slot" : "slots"}
          </span>
        </div>

        <div className="mt-6">
          {slots.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border px-4 py-10 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-accent/70 text-primary">
                <CalendarClock className="size-5" aria-hidden="true" />
              </span>
              <p className="mt-4 text-sm font-semibold text-foreground">
                No upcoming available slots
              </p>
              <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">
                This doctor has no open availability published right now. Check
                back later for updated consultation times.
              </p>
            </div>
          ) : (
            <div className="space-y-7">
              {groups.map((group) => (
                <section
                  key={group.date}
                  aria-labelledby={`availability-date-${group.date}`}
                >
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3
                      id={`availability-date-${group.date}`}
                      className="font-heading text-xl leading-tight tracking-[-0.02em] text-foreground"
                    >
                      {formatSlotDateLabel(group.date)}
                    </h3>
                    <span className="text-xs text-muted-foreground">
                      Dhaka time
                    </span>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {group.slots.map((slot) => (
                      <article
                        key={slot.id}
                        className="flex h-full flex-col rounded-2xl border border-border bg-background/60 p-4 sm:p-5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-heading text-xl leading-tight tracking-[-0.02em] text-foreground">
                            {formatSlotTimeRange(
                              slot.startTime,
                              slot.endTime,
                            )}
                          </p>
                          <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                            <Clock className="size-3 text-current" aria-hidden="true" />
                            Available
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-muted-foreground">
                          Asia/Dhaka time
                        </p>

                        <dl className="mt-4 space-y-2.5 text-sm">
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-muted-foreground">
                              Consultation fee
                            </dt>
                            <dd className="text-right font-semibold text-foreground">
                              {formatBdtFromMinor(slot.feeMinor)}
                            </dd>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <dt className="text-muted-foreground">Mode</dt>
                            <dd className="inline-flex items-center gap-1.5 text-right font-medium text-foreground">
                              {slot.mode === "Online" ? (
                                <Video
                                  className="size-3.5 text-primary"
                                  aria-hidden="true"
                                />
                              ) : (
                                <MapPin
                                  className="size-3.5 text-primary"
                                  aria-hidden="true"
                                />
                              )}
                              {slot.mode}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Clinic</dt>
                            <dd className="mt-0.5 font-medium leading-6 text-foreground">
                              {describeSlotClinic(
                                slot.clinicAffiliation,
                                slot.mode,
                              )}
                            </dd>
                          </div>
                        </dl>

                        <div className="mt-auto border-t border-border pt-4">
                          <Button
                            type="button"
                            size="sm"
                            className="w-full"
                            onClick={() => setSelectedSlot(slot)}
                          >
                            <CalendarPlus aria-hidden="true" />
                            Book appointment
                          </Button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        <p className="mt-6 border-t border-border pt-5 text-xs leading-5 text-muted-foreground">
          Clinic affiliations come from each doctor&apos;s current approved profile.
          Need scheduling help?{" "}
          <Link
            href="/contact"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Contact CareSync support
          </Link>
          .
        </p>
      </section>

      {selectedSlot && (
        <BookingDialog
          key={selectedSlot.id}
          doctor={doctor}
          slot={selectedSlot}
          onClose={() => setSelectedSlot(null)}
          onBooked={() => {
            void refreshAvailability();
          }}
          onRefresh={() => {
            void refreshAvailability();
          }}
        />
      )}
    </div>
  );
}
