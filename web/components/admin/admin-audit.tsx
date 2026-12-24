"use client";

import { useEffect, useState } from "react";
import { Loader2, ScrollText } from "lucide-react";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

import { Button } from "@/components/ui/button";
import { apiRequest, getApiErrorMessage } from "@/lib/api";

type AuditLog = { id: string; actorId: string | null; action: string; targetType: string; targetId: string; metadata: Record<string, unknown>; createdAt: string };
type Pagination = { page: number; limit: number; total: number };

export function AdminAuditPanel({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const [items, setItems] = useState<AuditLog[]>([]);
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
        const res = await apiRequest<{ logs: AuditLog[]; pagination: Pagination }>(`/api/admin/audit-logs?page=${page}&limit=20`);
        if (!cancelled) { setItems(res.logs); setPagination(res.pagination); }
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Could not load audit logs."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => { cancelled = true; };
  }, [page]);

  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.limit));

  return (
    <section id="admin-audit" className={`rounded-[2rem] border p-6 sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 0) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}>
      <div className="flex items-center gap-2"><ScrollText className="size-5 text-primary" aria-hidden="true" /><h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">Audit logs</h2></div>
      <p className="mt-1.5 text-sm text-muted-foreground">Recent administrative actions.</p>
      {loading ? <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading audit logs...</div> : error ? <div className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div> : items.length === 0 ? <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">No audit logs yet.</div> : (
        <>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead><tr className="border-b border-border text-muted-foreground"><th className="py-2 pr-3 font-medium">Time</th><th className="py-2 pr-3 font-medium">Action</th><th className="py-2 pr-3 font-medium">Target</th><th className="py-2 pr-3 font-medium">Actor</th><th className="py-2 font-medium">Metadata</th></tr></thead>
              <tbody>
                {items.map((l) => (
                  <tr key={l.id} className="border-b border-border/70 align-top">
                    <td className="py-3 pr-3 text-foreground">{new Date(l.createdAt).toLocaleString()}</td>
                    <td className="py-3 pr-3 text-foreground">{l.action}</td>
                    <td className="py-3 pr-3 text-foreground">{l.targetType}:{l.targetId}</td>
                    <td className="py-3 pr-3 font-mono text-xs text-muted-foreground">{l.actorId ?? "Unknown"}</td>
                    <td className="py-3 text-xs text-muted-foreground"><pre className="whitespace-pre-wrap font-sans">{JSON.stringify(l.metadata)}</pre></td>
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
