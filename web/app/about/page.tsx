import type { Metadata } from "next";
import { Check } from "lucide-react";

type AdvisoryTeamItem = {
  name: string;
  note: string;
};

type PartnerCenterItem = {
  name: string;
  note: string;
};

const advisoryTeam: readonly AdvisoryTeamItem[] = [
  {
    name: "Demo advisory team member",
    note: "Demonstration content only.",
  },
];

const partnerMedicalCenters: readonly PartnerCenterItem[] = [
  {
    name: "Demo partner medical center",
    note: "Demonstration content only.",
  },
];

const clinicalStandards = [
  "Doctor credentials are reviewed before a doctor can offer bookable appointments.",
  "Appointment status changes follow a defined lifecycle with no skipped transitions.",
  "Payment confirmation requires verified payment status, never a redirect.",
  "Private clinical records are limited to the people involved in an appointment.",
];

export const metadata: Metadata = {
  title: "About",
  description:
    "CareSync vision, mission, advisory team, partner medical centers, and clinical standards.",
};

export default function AboutPage() {
  return (
    <section
      aria-labelledby="about-page-title"
      className="relative isolate overflow-hidden border-b border-border/70 py-14 sm:py-20"
    >
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(135deg,var(--background)_28%,color-mix(in_oklch,var(--accent)_42%,var(--background))_100%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-32 right-[-8rem] -z-10 size-[28rem] rounded-full bg-accent/60 blur-3xl"
        aria-hidden="true"
      />

      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            About CareSync
          </p>
          <h1
            id="about-page-title"
            className="mt-4 font-heading text-4xl leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl"
          >
            About CareSync.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            CareSync is designed as a coordination layer around specialist
            care: clear discovery, verified doctor eligibility, protected
            records, and confirmed payments.
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <article className="flex h-full flex-col rounded-[1.75rem] border border-border bg-card p-6 shadow-sm shadow-black/[0.04] dark:shadow-black/40 sm:p-7">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              Vision
            </p>
            <h2 className="mt-4 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground">
              A clearer path to specialist care.
            </h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              We want people to find the right specialist, understand real
              availability, and follow through with care without losing
              control of their records or payments.
            </p>
          </article>

          <article className="flex h-full flex-col rounded-[1.75rem] border border-border bg-card p-6 shadow-sm shadow-black/[0.04] dark:shadow-black/40 sm:p-7">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              Mission
            </p>
            <h2 className="mt-4 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground">
              Coordination people can trust.
            </h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">
              CareSync connects discovery, booking, verified payment, and
              follow-up records in one protected experience.
            </p>
          </article>
        </div>

        <div className="mt-6 rounded-[1.75rem] border border-border bg-card p-6 shadow-sm shadow-black/[0.04] dark:shadow-black/40 sm:p-8">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Advisory team
          </p>
          <h2 className="mt-4 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground">
            Demonstration content
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The advisory team listed here is demonstration content and is not
            a real panel of medical advisors.
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {advisoryTeam.map((item) => (
              <li
                key={item.name}
                className="rounded-2xl border border-border bg-secondary/50 p-4"
              >
                <p className="text-sm font-semibold text-foreground">
                  {item.name}
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {item.note}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 rounded-[1.75rem] border border-border bg-card p-6 shadow-sm shadow-black/[0.04] dark:shadow-black/40 sm:p-8">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Partner medical centers
          </p>
          <h2 className="mt-4 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground">
            Demonstration content
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            The partner medical centers listed here are demonstration
            content and are not real partnerships.
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {partnerMedicalCenters.map((item) => (
              <li
                key={item.name}
                className="rounded-2xl border border-border bg-secondary/50 p-4"
              >
                <p className="text-sm font-semibold text-foreground">
                  {item.name}
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  {item.note}
                </p>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 rounded-[1.75rem] border border-border bg-card p-6 shadow-sm shadow-black/[0.04] dark:shadow-black/40 sm:p-8">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            Clinical standards
          </p>
          <h2 className="mt-4 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground">
            What CareSync enforces
          </h2>
          <ul className="mt-5 space-y-3">
            {clinicalStandards.map((standard) => (
              <li
                key={standard}
                className="flex gap-3 text-sm leading-6 text-foreground"
              >
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <Check className="size-3" aria-hidden="true" />
                </span>
                {standard}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
