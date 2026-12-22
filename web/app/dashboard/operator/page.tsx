import type { Metadata } from "next";

import { DoctorVerificationWorkspace } from "@/components/doctor-verification/verification-workspace";

export const metadata: Metadata = {
  title: "Doctor verification",
  description:
    "Submit and track your CareSync doctor verification application and private license documents.",
};

export default function OperatorDashboardPage() {
  return (
    <section
      aria-labelledby="operator-dashboard-title"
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
            Doctor workspace
          </p>
          <h1
            id="operator-dashboard-title"
            className="mt-4 font-heading text-4xl leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl"
          >
            Your verification workspace.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Save your professional details, upload private license documents,
            and submit your application for admin review. Only approved doctors
            can offer bookable consultations; until then this workspace is your
            doctor dashboard.
          </p>
        </div>

        <div className="mt-10">
          <DoctorVerificationWorkspace />
        </div>
      </div>
    </section>
  );
}
