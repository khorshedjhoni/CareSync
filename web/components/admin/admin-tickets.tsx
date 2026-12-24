"use client";

import { useEffect, useState } from "react";
import { Loader2, Ticket } from "lucide-react";
import { toast } from "@/lib/toast";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

import { Button } from "@/components/ui/button";
import { apiRequest, getApiErrorMessage } from "@/lib/api";

type TicketItem = { id: string; name: string; email: string; subject: string; message: string; status: "Open" | "In Progress" | "Resolved" | "Closed"; createdAt: string };
type Pagination = { page: number; limit: number; total: number };
const STATUSES: TicketItem["status"][] = ["Open", "In Progress", "Resolved", "Closed"];

export function AdminTicketsPanel({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const [items, setItems] = useState<TicketItem[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 20, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<{ tickets: TicketItem[]; pagination: Pagination }>(`/api/admin/support-tickets?page=${page}&limit=20`);
        if (cancelled) return;
        setItems(res.tickets);
        setPagination(res.pagination);
      } catch (e) {
        if (cancelled) return;
        setError(getApiErrorMessage(e, "Could not load tickets."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => { cancelled = true; };
  }, [page, reloadKey]);

  async function updateStatus(id: string, status: TicketItem["status"]) {
    setBusyId(id);
    try {
      const res = await apiRequest<{ ticket: TicketItem }>(`/api/admin/support-tickets/${encodeURIComponent(id)}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      setItems((prev) => prev.map((t) => (t.id === id ? res.ticket : t)));
      toast.success("Ticket status updated.");
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Could not update ticket."));
    } finally {
      setBusyId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.limit));

  return (
    <section id="admin-tickets" className={`rounded-[2rem] border p-6 sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 0) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><Ticket className="size-5 text-primary" aria-hidden="true" /><h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">Support tickets</h2></div>
          <p className="mt-1.5 text-sm text-muted-foreground">Review and update contact/support requests.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => setReloadKey((k) => k + 1)} disabled={loading}>Refresh</Button>
      </div>
      {loading ? (
        <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading tickets...</div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">No tickets found.</div>
      ) : (
        <>
          <div className="mt-6 grid gap-3">
            {items.map((t) => (
              <article key={t.id} className="rounded-2xl border border-border bg-background/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground">{t.subject}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{t.name} · {t.email}</p>
                  </div>
                  <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={t.status} disabled={busyId === t.id} onChange={(e) => void updateStatus(t.id, e.target.value as TicketItem["status"])}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-foreground">{t.message}</p>
                <p className="mt-2 text-xs text-muted-foreground">{new Date(t.createdAt).toLocaleString()}</p>
              </article>
            ))}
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
