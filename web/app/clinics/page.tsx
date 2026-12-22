import type { Metadata } from "next";

import { ClinicsDirectory } from "@/components/clinics/clinics-directory";

export const metadata: Metadata = {
  title: "Clinics & Departments",
  description: "Browse CareSync departments and find specialists by clinic and department.",
};

export default function ClinicsPage() {
  return (
    <section className="border-b border-border/70 py-14 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Clinics & departments</p>
          <h1 className="mt-4 font-heading text-4xl leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl">Care organized by department.</h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">Browse departments and continue to verified specialists who are available for booking.</p>
        </div>
        <div className="mt-10">
          <ClinicsDirectory />
        </div>
      </div>
    </section>
  );
}
