import type { Metadata } from "next";

import { AiChat } from "@/components/ai/ai-chat";

export const metadata: Metadata = {
  title: "AI Health Assistant",
  description:
    "Chat with CareSync's AI Health Assistant for general health guidance and relevant specialist suggestions. Not a diagnosis or prescription.",
};

export default function AiAssistantPage() {
  return (
    <section
      aria-labelledby="ai-assistant-title"
      className="relative isolate overflow-hidden border-b border-border/70 py-14 sm:py-20"
    >
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(135deg,var(--background)_28%,color-mix(in_oklch,var(--accent)_42%,var(--background))_100%)]"
        aria-hidden="true"
      />
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
            AI Health Assistant
          </p>
          <h1
            id="ai-assistant-title"
            className="mt-4 font-heading text-4xl leading-[1.08] tracking-[-0.03em] text-foreground sm:text-5xl"
          >
            Get general guidance before you book.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            Describe your symptoms or health question. CareSync can suggest a
            relevant department and show verified, bookable specialists from the
            platform. It cannot diagnose conditions or prescribe medication.
          </p>
        </div>

        <div className="mt-10">
          <AiChat />
        </div>
      </div>
    </section>
  );
}
