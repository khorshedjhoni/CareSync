import type { Metadata } from "next";
import Link from "next/link";

import { AdminAnalyticsPanel } from "@/components/admin/admin-analytics";
import { AdminAuditPanel } from "@/components/admin/admin-audit";
import { AdminBookingsPanel } from "@/components/admin/admin-bookings";
import { AdminPaymentsPanel } from "@/components/admin/admin-payments";
import { AdminTaxonomyPanel } from "@/components/admin/admin-taxonomy";
import { AdminTicketsPanel } from "@/components/admin/admin-tickets";
import { AdminUserManagement } from "@/components/admin/admin-user-management";
import { AdminVerificationReview } from "@/components/admin/verification-review";
import { DashboardRoleGuard } from "@/components/auth/dashboard-role-guard";
import { dashboardTone } from "@/components/dashboard/dashboard-section";

export const metadata: Metadata = {
  title: "Admin dashboard",
  description:
    "Manage verification, users, bookings, payments, tickets, taxonomy, analytics, and audit logs.",
};

const navItems = [
  { href: "#admin-analytics", label: "Analytics" },
  { href: "#admin-users", label: "Users" },
  { href: "#admin-verification", label: "Verification" },
  { href: "#admin-bookings", label: "Bookings" },
  { href: "#admin-payments", label: "Payments" },
  { href: "#admin-tickets", label: "Tickets" },
  { href: "#admin-taxonomy", label: "Taxonomy" },
  { href: "#admin-audit", label: "Audit logs" },
];

export default function AdminDashboardPage() {
  return (
    <DashboardRoleGuard allowedRole="ADMIN">
    <section aria-labelledby="admin-dashboard-title" className="relative isolate overflow-hidden border-b border-border/70 py-14 sm:py-20">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(135deg,var(--background)_28%,color-mix(in_oklch,var(--accent)_42%,var(--background))_100%)]" aria-hidden="true" />
      <div className="pointer-events-none absolute -top-32 -right-24 -z-10 size-[28rem] rounded-full bg-accent/60 blur-3xl" aria-hidden="true" />

      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Admin workspace</p>
          <h1 id="admin-dashboard-title" className="mt-4 font-heading text-4xl leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">Platform operations.</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Review verification, manage users, monitor bookings and payments, handle tickets, manage taxonomy, and inspect audit logs.
          </p>
        </div>

        <nav aria-label="Admin sections" className="mt-8 flex flex-wrap gap-2">
          {navItems.map((item, index) => (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-full border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent/50 ${dashboardTone(index) === "a" ? "border-primary/20 bg-(--section-a)" : "border-border bg-(--section-b)"}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="mt-10 space-y-6">
          <div id="admin-analytics"><AdminAnalyticsPanel tone={dashboardTone(0)} /></div>
          <div id="admin-users"><AdminUserManagement tone={dashboardTone(1)} /></div>
          <div id="admin-verification"><AdminVerificationReview tone={dashboardTone(2)} /></div>
          <div id="admin-bookings"><AdminBookingsPanel tone={dashboardTone(3)} /></div>
          <div id="admin-payments"><AdminPaymentsPanel tone={dashboardTone(4)} /></div>
          <div id="admin-tickets"><AdminTicketsPanel tone={dashboardTone(5)} /></div>
          <div id="admin-taxonomy"><AdminTaxonomyPanel tone={dashboardTone(6)} /></div>
          <div id="admin-audit"><AdminAuditPanel tone={dashboardTone(7)} /></div>
        </div>
      </div>
    </section>
    </DashboardRoleGuard>
  );
}
