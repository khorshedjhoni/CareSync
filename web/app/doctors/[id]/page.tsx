import type { Metadata } from "next";

import { PublicDoctorAvailability } from "@/components/doctors/public-doctor-availability";

export const metadata: Metadata = {
  title: "Doctor availability",
  description:
    "View an approved CareSync doctor's upcoming consultation slots, fees in BDT, consultation modes, and clinic affiliation.",
};

export default async function DoctorAvailabilityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <section
      aria-labelledby="doctor-availability-page-title"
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
            Public availability
          </p>
          <h1
            id="doctor-availability-page-title"
            className="mt-4 font-heading text-4xl leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl"
          >
            Doctor availability and clinic details.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Review this approved doctor&apos;s upcoming consultation slots,
            consultation fees in BDT, and clinic context. Times are shown in
            Asia/Dhaka (UTC+06:00).
          </p>
        </div>

        <div className="mt-10">
          <PublicDoctorAvailability key={id} doctorId={id} />
        </div>
      </div>
    </section>
  );
}
