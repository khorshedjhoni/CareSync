"use client";

import { useEffect, useState } from "react";
import { BarChart3, Loader2 } from "lucide-react";

import { DashboardSection, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";
import { apiRequest, getApiErrorMessage } from "@/lib/api";
import { formatBdtFromMinor } from "@/lib/slot-types";

type DoctorAnalytics = {
  totalRevenueMinor: number;
  monthlyAppointmentVolume: Array<{ month: string; count: number }>;
  averagePatientRating: number | null;
  totalAppointmentCount: number;
  includesDemoData: boolean;
};

export function DoctorAnalyticsWorkspace({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const [data, setData] = useState<DoctorAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ analytics: DoctorAnalytics }>("/api/analytics/operator");
        if (!cancelled) setData(res.analytics);
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Could not load analytics."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <DashboardSection
      id="earnings"
      tone={tone}
      icon={BarChart3}
      title="Analytics"
      description="Your paid, non-cancelled appointment and revenue summary."
      contentClassName="mt-4"
    >
      {data?.includesDemoData && (
        <p className="mb-4 inline-flex rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">Includes demo data</p>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading analytics...</div>
      ) : error ? (
        <div className="rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-border bg-card/80 p-4"><p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Total revenue</p><p className="mt-2 font-heading text-2xl text-foreground">{formatBdtFromMinor(data.totalRevenueMinor)}</p></div>
            <div className="rounded-2xl border border-border bg-card/80 p-4"><p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Average rating</p><p className="mt-2 font-heading text-2xl text-foreground">{data.averagePatientRating?.toFixed(2) ?? "—"}</p></div>
            <div className="rounded-2xl border border-border bg-card/80 p-4"><p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Total appointments</p><p className="mt-2 font-heading text-2xl text-foreground">{data.totalAppointmentCount}</p><p className="mt-1 text-xs text-muted-foreground">Paid, not cancelled</p></div>
            <div className="rounded-2xl border border-border bg-card/80 p-4"><p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Months tracked</p><p className="mt-2 font-heading text-2xl text-foreground">{data.monthlyAppointmentVolume.length}</p></div>
          </div>
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-foreground">Monthly paid appointment volume (Asia/Dhaka)</h3>
            {data.monthlyAppointmentVolume.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No paid appointment volume yet.</p>
            ) : (
              <div className="mt-3 grid gap-2">
                {data.monthlyAppointmentVolume.map((row) => (
                  <div key={row.month} className="flex items-center justify-between rounded-xl border border-border/70 bg-card/70 px-4 py-3 text-sm">
                    <span className="text-foreground">{row.month}</span>
                    <span className="font-semibold text-foreground">{row.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </DashboardSection>
  );
}
