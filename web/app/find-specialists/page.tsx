import { Suspense } from "react";
import type { Metadata } from "next";

import { FindSpecialistsClient } from "@/components/doctors-discovery/find-specialists-client";

export const metadata: Metadata = {
  title: "Find Specialists",
  description: "Search and filter verified CareSync doctors by department, condition, location, fee, and consultation mode.",
};

export default function FindSpecialistsPage() {
  return (
    <section className="border-b border-border/70 py-14 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Find specialists</p>
          <h1 className="mt-4 font-heading text-4xl leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">Find the right doctor for your next visit.</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">Search verified, bookable specialists by name, department, condition, city, fee, and consultation mode.</p>
        </div>
        <div className="mt-10">
          <Suspense fallback={<div className="rounded-[2rem] border border-border bg-card p-8 text-sm text-muted-foreground">Loading specialists...</div>}>
            <FindSpecialistsClient />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
