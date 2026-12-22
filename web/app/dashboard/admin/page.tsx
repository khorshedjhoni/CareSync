import type { Metadata } from "next";

import { AdminAnalyticsPanel } from "@/components/admin/admin-analytics";
import { AdminUserManagement } from "@/components/admin/admin-user-management";
import { AdminVerificationReview } from "@/components/admin/verification-review";

export const metadata: Metadata = {
  title: "Admin dashboard",
  description:
    "Review doctor verification applications, manage users, and monitor platform analytics.",
};

export default function AdminDashboardPage() {
  return (
    <section
      aria-labelledby="admin-dashboard-title"
      className="relative isolate overflow-hidden border-b border-border/70 py-14 sm:py-20"
    >
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(135deg,var(--background)_28%,color-mix(in_oklch,var(--accent)_42%,var(--background))_100%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-32 -right-24 -z-10 size-[28rem] rounded-full bg-accent/60 blur-3xl"
        aria-hidden="true"
      />

      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Admin workspace
          </p>
          <h1
            id="admin-dashboard-title"
            className="mt-4 font-heading text-4xl leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl"
          >
            Platform operations.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Review doctor applications, manage users, and monitor database-backed platform analytics.
          </p>
        </div>

        <div className="mt-10 space-y-6">
          <AdminAnalyticsPanel />
          <AdminUserManagement />
          <AdminVerificationReview />
        </div>
      </div>
    </section>
  );
}
