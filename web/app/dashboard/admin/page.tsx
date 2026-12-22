import type { Metadata } from "next";

import { AdminVerificationReview } from "@/components/admin/verification-review";

export const metadata: Metadata = {
  title: "Admin verification review",
  description:
    "Review doctor verification applications, inspect private license documents, and manage verification badges.",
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
            Doctor verification review.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Inspect submitted applications and private license documents,
            approve or reject pending revisions with feedback, and manage
            display-only verification badges.
          </p>
        </div>

        <div className="mt-10">
          <AdminVerificationReview />
        </div>
      </div>
    </section>
  );
}
