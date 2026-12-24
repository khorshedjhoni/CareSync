"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Loader2 } from "lucide-react";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

import { Button } from "@/components/ui/button";
import { apiRequest, getApiErrorMessage } from "@/lib/api";
import { formatBdtFromMinor, formatSlotDateLabel, formatSlotTimeRange } from "@/lib/slot-types";

type AdminAppointment = {
  id: string;
  patientName: string;
  doctorProfessionalName: string;
  doctorSpecialtyOrDepartment: string;
  date: string;
  startTime: string;
  endTime: string;
  mode: string;
  clinicAffiliation: string | null;
  feeMinor: number;
  status: string;
  paymentStatus: string;
  attendance: string;
  createdAt: string;
};

type Pagination = { page: number; limit: number; total: number };

export function AdminBookingsPanel({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const [items, setItems] = useState<AdminAppointment[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ appointments: AdminAppointment[]; pagination: Pagination }>(`/api/admin/appointments?page=${page}&limit=20`);
        if (!cancelled) { setItems(res.appointments); setPagination(res.pagination); }
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Could not load bookings."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => { cancelled = true; };
  }, [page]);

  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.limit));

  return (
    <section id="admin-bookings" className={`rounded-[2rem] border p-6 sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 0) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}>
      <div className="flex items-center gap-2">
        <CalendarDays className="size-5 text-primary" aria-hidden="true" />
        <h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">Bookings</h2>
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">All appointment bookings (metadata only; symptom notes and clinical documents are not shown).</p>
      {loading ? (
        <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading bookings...</div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">No bookings found.</div>
      ) : (
        <>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead><tr className="border-b border-border text-muted-foreground"><th className="py-2 pr-3 font-medium">Patient</th><th className="py-2 pr-3 font-medium">Doctor</th><th className="py-2 pr-3 font-medium">When</th><th className="py-2 pr-3 font-medium">Mode</th><th className="py-2 pr-3 font-medium">Fee</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 pr-3 font-medium">Payment</th><th className="py-2 font-medium">Attendance</th></tr></thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id} className="border-b border-border/70 align-top">
                    <td className="py-3 pr-3 text-foreground">{a.patientName}</td>
                    <td className="py-3 pr-3"><p className="text-foreground">{a.doctorProfessionalName}</p><p className="text-xs text-muted-foreground">{a.doctorSpecialtyOrDepartment}</p></td>
                    <td className="py-3 pr-3 text-foreground">{formatSlotDateLabel(a.date)}<div className="text-xs text-muted-foreground">{formatSlotTimeRange(a.startTime, a.endTime)}</div></td>
                    <td className="py-3 pr-3 text-foreground">{a.mode}</td>
                    <td className="py-3 pr-3 text-foreground">{formatBdtFromMinor(a.feeMinor)}</td>
                    <td className="py-3 pr-3 text-foreground">{a.status}</td>
                    <td className="py-3 pr-3 text-foreground">{a.paymentStatus}</td>
                    <td className="py-3 text-foreground">{a.attendance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 text-sm">
            <p className="text-muted-foreground">Page {pagination.page} of {totalPages} · {pagination.total} total</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button type="button" variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
