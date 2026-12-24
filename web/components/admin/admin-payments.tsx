"use client";

import { useEffect, useState } from "react";
import { CreditCard, Loader2 } from "lucide-react";
import { dashboardTone, type DashboardSectionTone } from "@/components/dashboard/dashboard-section";

import { Button } from "@/components/ui/button";
import { apiRequest, getApiErrorMessage } from "@/lib/api";
import { formatBdtFromMinor } from "@/lib/slot-types";

type AdminPayment = {
  id: string;
  appointmentId: string;
  amountMinor: number;
  currency: string;
  status: string;
  reconciliationState: string;
  stripeSessionId: string | null;
  stripePaymentIntentId: string | null;
  manualReviewReason: string | null;
  createdAt: string;
  paidAt: string | null;
};
type Pagination = { page: number; limit: number; total: number };

export function AdminPaymentsPanel({ tone = "a" }: { tone?: DashboardSectionTone }) {
  const [items, setItems] = useState<AdminPayment[]>([]);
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
        const res = await apiRequest<{ payments: AdminPayment[]; pagination: Pagination }>(`/api/admin/payments?page=${page}&limit=20`);
        if (!cancelled) { setItems(res.payments); setPagination(res.pagination); }
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Could not load payments."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => { cancelled = true; };
  }, [page]);

  const totalPages = Math.max(1, Math.ceil(pagination.total / pagination.limit));

  return (
    <section id="admin-payments" className={`rounded-[2rem] border p-6 sm:p-8 ${dashboardTone((tone === "a" ? 0 : 1) + 0) === "a" ? "border-primary/15 bg-(--section-a)" : "border-border bg-(--section-b)"}`}>
      <div className="flex items-center gap-2">
        <CreditCard className="size-5 text-primary" aria-hidden="true" />
        <h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">Payments / transactions</h2>
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">Payment attempts and reconciliation state.</p>
      {loading ? (
        <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading payments...</div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">No payment records found.</div>
      ) : (
        <>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead><tr className="border-b border-border text-muted-foreground"><th className="py-2 pr-3 font-medium">Appointment</th><th className="py-2 pr-3 font-medium">Amount</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 pr-3 font-medium">Reconciliation</th><th className="py-2 pr-3 font-medium">Stripe</th><th className="py-2 font-medium">Created</th></tr></thead>
              <tbody>
                {items.map((p) => (
                  <tr key={p.id} className="border-b border-border/70 align-top">
                    <td className="py-3 pr-3 font-mono text-xs text-foreground">{p.appointmentId}</td>
                    <td className="py-3 pr-3 text-foreground">{formatBdtFromMinor(p.amountMinor)}</td>
                    <td className="py-3 pr-3 text-foreground">{p.status}</td>
                    <td className="py-3 pr-3 text-foreground">{p.reconciliationState}{p.manualReviewReason ? <div className="text-xs text-amber-700 dark:text-amber-300">{p.manualReviewReason}</div> : null}</td>
                    <td className="py-3 pr-3 text-xs text-muted-foreground">{p.stripePaymentIntentId ?? p.stripeSessionId ?? "—"}</td>
                    <td className="py-3 text-foreground">{new Date(p.createdAt).toLocaleString()}</td>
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
