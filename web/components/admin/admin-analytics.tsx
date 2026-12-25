"use client";

import { useEffect, useState } from "react";
import { BarChart3, Loader2 } from "lucide-react";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

import { apiRequest, getApiErrorMessage } from "@/lib/api";
import { formatBdtFromMinor } from "@/lib/slot-types";

type AdminAnalytics = {
  totalRevenueMinor: number;
  totalUsers: number;
  activeAppointments: number;
  topSpecialties: Array<{ specialty: string; count: number }>;
  includesDemoData: boolean;
};

export function AdminAnalyticsPanel({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ analytics: AdminAnalytics }>("/api/admin/analytics");
        if (!cancelled) setData(res.analytics);
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Could not load admin analytics."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => { cancelled = true; };
  }, []);

  const topSpecialty = data?.topSpecialties[0] ?? null;

  return (
    <section className={`rounded-[2rem] border p-6 sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 0) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}>
      <div className="flex items-center gap-2">
        <BarChart3 className="size-5 text-primary" aria-hidden="true" />
        <h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">Platform analytics</h2>
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">Database-backed platform metrics.</p>
      {data?.includesDemoData && (
        <p className="mt-3 inline-flex rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">Includes demo data</p>
      )}
      {loading ? (
        <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading analytics...</div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>
      ) : data ? (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-border bg-background/60 p-4"><p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Total revenue</p><p className="mt-2 font-heading text-2xl text-foreground">{formatBdtFromMinor(data.totalRevenueMinor)}</p></div>
            <div className="rounded-2xl border border-border bg-background/60 p-4"><p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Total users</p><p className="mt-2 font-heading text-2xl text-foreground">{data.totalUsers}</p></div>
            <div className="rounded-2xl border border-border bg-background/60 p-4"><p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Active appointments</p><p className="mt-2 font-heading text-2xl text-foreground">{data.activeAppointments}</p></div>
            <div className="rounded-2xl border border-border bg-background/60 p-4"><p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Top specialties</p>{topSpecialty ? <><p className="mt-2 truncate font-heading text-xl text-foreground" title={topSpecialty.specialty}>{topSpecialty.specialty}</p><p className="mt-1 text-xs font-medium text-muted-foreground">{topSpecialty.count} {topSpecialty.count === 1 ? "appointment" : "appointments"}</p></> : <p className="mt-2 font-heading text-2xl text-foreground">—</p>}</div>
          </div>
          <div className="mt-6">
            <h3 className="text-sm font-semibold text-foreground">Top specialties</h3>
            {data.topSpecialties.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No specialty data yet.</p>
            ) : (
              <div className="mt-3 grid gap-2">
                {data.topSpecialties.map((row) => (
                  <div key={row.specialty} className="flex items-center justify-between rounded-xl border border-border/70 bg-background/50 px-4 py-3 text-sm">
                    <span className="text-foreground">{row.specialty}</span>
                    <span className="font-semibold text-foreground">{row.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}
