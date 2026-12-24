"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  History,
  Loader2,
  PlayCircle,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import { ClinicalRecordDialog } from "@/components/doctor-dashboard/clinical-record-dialog";
import { apiRequest, getApiErrorMessage } from "@/lib/api";
import type { Appointment, AppointmentAttendance } from "@/lib/appointment-types";
import type { DashboardSectionTone } from "@/components/dashboard/dashboard-section";
import { formatBdtFromMinor, formatSlotDateLabel, formatSlotTimeRange } from "@/lib/slot-types";

type QueueAppointment = Appointment & {
  visitHistory: Array<{
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    status: Appointment["status"];
    attendance: AppointmentAttendance;
    symptomNote: string;
  }>;
};

type QueueResponse = {
  appointments: QueueAppointment[];
  totalAppointments: number;
};

function statusTone(status: Appointment["status"]): string {
  switch (status) {
    case "Confirmed":
      return "bg-primary/10 text-primary";
    case "In-Progress":
      return "bg-sky-500/10 text-sky-700 dark:text-sky-300";
    case "Completed":
      return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    default:
      return "bg-muted text-muted-foreground";
  }
}

function attendanceTone(attendance: AppointmentAttendance): string {
  switch (attendance) {
    case "Present":
      return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
    case "Absent":
      return "bg-destructive/10 text-destructive";
    default:
      return "bg-amber-500/15 text-amber-800 dark:text-amber-300";
  }
}

export function DoctorQueueWorkspace({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const [appointments, setAppointments] = useState<QueueAppointment[]>([]);
  const [totalAppointments, setTotalAppointments] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [clinicalAppointmentId, setClinicalAppointmentId] = useState<string | null>(null);
  const [clinicalCanEdit, setClinicalCanEdit] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<QueueResponse>("/api/doctor/queue");
      setAppointments(data.appointments);
      setTotalAppointments(data.totalAppointments);
    } catch (e) {
      setError(getApiErrorMessage(e, "We couldn't load your patient queue."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const data = await apiRequest<QueueResponse>("/api/doctor/queue");
        if (cancelled) return;
        setAppointments(data.appointments);
        setTotalAppointments(data.totalAppointments);
      } catch (e) {
        if (cancelled) return;
        setError(getApiErrorMessage(e, "We couldn't load your patient queue."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => { cancelled = true; };
  }, []);

  const activeCount = useMemo(
    () => appointments.filter((a) => a.status === "Confirmed" || a.status === "In-Progress").length,
    [appointments],
  );

  async function runAction(key: string, action: () => Promise<void>) {
    setBusyKey(key);
    try {
      await action();
      await load();
    } finally {
      setBusyKey(null);
    }
  }

  async function startAppointment(id: string) {
    await runAction(`start:${id}`, async () => {
      try {
        await apiRequest<{ appointment: Appointment }>(`/api/appointments/${encodeURIComponent(id)}/start`, {
          method: "POST",
        });
        toast.success("Appointment marked as in progress.");
      } catch (e) {
        toast.error(getApiErrorMessage(e, "Could not start this appointment."));
      }
    });
  }

  async function completeAppointment(id: string) {
    await runAction(`complete:${id}`, async () => {
      try {
        await apiRequest<{ appointment: Appointment }>(`/api/appointments/${encodeURIComponent(id)}/complete`, {
          method: "POST",
        });
        toast.success("Appointment marked as completed.");
      } catch (e) {
        toast.error(getApiErrorMessage(e, "Could not complete this appointment."));
      }
    });
  }

  async function markAttendance(id: string, attendance: "Present" | "Absent") {
    await runAction(`attendance:${id}:${attendance}`, async () => {
      try {
        await apiRequest<{ appointment: Appointment }>(`/api/appointments/${encodeURIComponent(id)}/attendance`, {
          method: "PATCH",
          body: JSON.stringify({ attendance }),
        });
        toast.success(`Attendance marked as ${attendance.toLowerCase()}.`);
      } catch (e) {
        toast.error(getApiErrorMessage(e, "Could not update attendance."));
      }
    });
  }

  return (
    <section
      id="queue"
      className={`scroll-mt-24 rounded-[2rem] border p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8 ${tone === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-1 h-12 w-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Patient queue</p>
            <h2 className="mt-2 font-heading text-3xl leading-tight tracking-[-0.025em] text-foreground">Today&apos;s appointments and visit history</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
              Manage your own confirmed appointments, progress them in order, and record attendance. Symptom notes and visit history are shown only for your own patients.
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={loading ? "animate-spin" : ""} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-border bg-background/60 p-4">
          <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Total appointments</p>
          <p className="mt-2 font-heading text-2xl text-foreground">{totalAppointments}</p>
        </div>
        <div className="rounded-2xl border border-border bg-background/60 p-4">
          <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Active queue</p>
          <p className="mt-2 font-heading text-2xl text-foreground">{activeCount}</p>
        </div>
        <div className="rounded-2xl border border-border bg-background/60 p-4">
          <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Shown records</p>
          <p className="mt-2 font-heading text-2xl text-foreground">{appointments.length}</p>
        </div>
      </div>

      {error && (
        <div role="alert" className="mt-5 flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      {loading ? (
        <div role="status" className="mt-6 flex items-center justify-center gap-2.5 rounded-2xl border border-border bg-background/50 px-6 py-12 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Loading your queue...
        </div>
      ) : appointments.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          No confirmed or completed appointments in your queue yet.
        </div>
      ) : (
        <div className="mt-6 grid gap-4">
          {appointments.map((appointment) => {
            const startBusy = busyKey === `start:${appointment.id}`;
            const completeBusy = busyKey === `complete:${appointment.id}`;
            const presentBusy = busyKey === `attendance:${appointment.id}:Present`;
            const absentBusy = busyKey === `attendance:${appointment.id}:Absent`;
            return (
              <article key={appointment.id} className="rounded-2xl border border-border bg-background/60 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="flex items-center gap-2 font-heading text-xl tracking-[-0.02em] text-foreground">
                      <UserRound className="size-4 text-primary" aria-hidden="true" />
                      {appointment.patientName}
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {formatSlotDateLabel(appointment.date)} · {formatSlotTimeRange(appointment.startTime, appointment.endTime)} · {appointment.mode}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone(appointment.status)}`}>{appointment.status}</span>
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${attendanceTone(appointment.attendance)}`}>
                      Attendance: {appointment.attendance}
                    </span>
                  </div>
                </div>

                <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div><dt className="text-muted-foreground">Appointment ID</dt><dd className="mt-0.5 break-all font-medium text-foreground">{appointment.id}</dd></div>
                  <div><dt className="text-muted-foreground">Payment</dt><dd className="mt-0.5 font-medium text-foreground">{appointment.paymentStatus}</dd></div>
                  <div><dt className="text-muted-foreground">Fee</dt><dd className="mt-0.5 font-medium text-foreground">{formatBdtFromMinor(appointment.feeMinor)}</dd></div>
                  <div><dt className="text-muted-foreground">Clinic</dt><dd className="mt-0.5 font-medium text-foreground">{appointment.clinicAffiliation ?? "Not listed"}</dd></div>
                </dl>

                <div className="mt-4 rounded-xl border border-border/80 bg-card px-4 py-3">
                  <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Symptom note</p>
                  <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-foreground">{appointment.symptomNote}</p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {appointment.status === "Confirmed" && (
                    <Button type="button" onClick={() => void startAppointment(appointment.id)} disabled={Boolean(busyKey)}>
                      {startBusy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <PlayCircle aria-hidden="true" />}
                      Start consultation
                    </Button>
                  )}
                  {appointment.status === "In-Progress" && (
                    <Button type="button" onClick={() => void completeAppointment(appointment.id)} disabled={Boolean(busyKey)}>
                      {completeBusy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
                      Mark completed
                    </Button>
                  )}
                  {(appointment.status === "Confirmed" || appointment.status === "In-Progress" || appointment.status === "Completed") && (
                    <>
                      <Button type="button" variant="outline" onClick={() => void markAttendance(appointment.id, "Present")} disabled={Boolean(busyKey)}>
                        {presentBusy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Clock3 aria-hidden="true" />}
                        Mark present
                      </Button>
                      <Button type="button" variant="outline" onClick={() => void markAttendance(appointment.id, "Absent")} disabled={Boolean(busyKey)}>
                        {absentBusy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Clock3 aria-hidden="true" />}
                        Mark absent
                      </Button>
                    </>
                  )}
                  {(appointment.status === "In-Progress" || appointment.status === "Completed") && (
                    <Button type="button" variant="outline" onClick={() => { setClinicalAppointmentId(appointment.id); setClinicalCanEdit(true); }} disabled={Boolean(busyKey)}>
                      Clinical records
                    </Button>
                  )}
                </div>

                <div className="mt-5 border-t border-border/70 pt-4">
                  <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <History className="size-4 text-primary" aria-hidden="true" />
                    Previous visits with you
                  </p>
                  {appointment.visitHistory.length === 0 ? (
                    <p className="mt-2 text-sm text-muted-foreground">No previous visits with this doctor on record.</p>
                  ) : (
                    <div className="mt-3 grid gap-2">
                      {appointment.visitHistory.map((visit) => (
                        <div key={visit.id} className="rounded-xl border border-border/70 bg-card px-3 py-3 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-medium text-foreground">
                              {formatSlotDateLabel(visit.date)} · {formatSlotTimeRange(visit.startTime, visit.endTime)}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusTone(visit.status)}`}>{visit.status}</span>
                              <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${attendanceTone(visit.attendance)}`}>{visit.attendance}</span>
                            </div>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-muted-foreground">{visit.symptomNote}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ClinicalRecordDialog
        appointmentId={clinicalAppointmentId}
        canEdit={clinicalCanEdit}
        onClose={() => setClinicalAppointmentId(null)}
      />
    </section>
  );
}
