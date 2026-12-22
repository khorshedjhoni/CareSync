import type { Metadata } from "next";

import { ContactPage } from "@/components/contact/contact-page";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Send a message to CareSync support or request emergency guidance. Contact details come from the public config endpoint.",
};

export default function ContactPageRoute() {
  return (
    <section
      aria-labelledby="contact-page-title"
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
            Contact
          </p>
          <h1
            id="contact-page-title"
            className="mt-4 font-heading text-4xl leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl"
          >
            Contact CareSync.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Send a message and it is stored as a support ticket. Support and
            emergency contact details are published through the public
            config, and the map below is an interactive demonstration with
            illustrative coordinates.
          </p>
        </div>

        <div className="mt-10">
          <ContactPage />
        </div>
      </div>
    </section>
  );
}
