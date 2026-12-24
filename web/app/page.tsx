import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Check,
  ClipboardList,
  CreditCard,
  FileHeart,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserRoundCheck,
} from "lucide-react";

import { Hero } from "@/components/hero";
import { DepartmentsSection, MetricsSection, QuickLinksSection, TestimonialsSection, TopRatedDoctorsSection } from "@/components/home/home-sections";
import { Button } from "@/components/ui/button";

const principles = [
  {
    icon: UserRoundCheck,
    title: "Verified expertise",
    description:
      "Doctors complete a professional review before their profiles can offer bookable appointments. Credentials and verification status stay distinct.",
  },
  {
    icon: CalendarClock,
    title: "Availability you can understand",
    description:
      "See consultation mode, clinic context, and appointment times together. A slot is reserved while you complete payment, so two people cannot book the same opening.",
  },
  {
    icon: FileHeart,
    title: "A connected record",
    description:
      "Appointments, payment receipts, consultation notes, and prescriptions stay organized in one protected place for the people involved in your care.",
  },
];

const steps = [
  {
    number: "01",
    label: "Find Doctor",
    icon: Search,
    description:
      "Explore specialists by department, medical condition, city, consultation mode, or fee.",
  },
  {
    number: "02",
    label: "Pick Slot",
    icon: CalendarClock,
    description:
      "Choose from available appointment times and share the symptoms you want your doctor to know about.",
  },
  {
    number: "03",
    label: "Instant Payment",
    icon: CreditCard,
    description:
      "Complete a secure Stripe Checkout payment. Your appointment confirms only after the payment is verified.",
  },
  {
    number: "04",
    label: "Get Consultation",
    icon: Stethoscope,
    description:
      "Meet your doctor in person or online, then return for your notes, prescription, and follow-up documents.",
  },
];

export default function HomePage() {
  return (
    <>
      <Hero />

      <TopRatedDoctorsSection />
      <DepartmentsSection />

      <section className="py-20 sm:py-24">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              Care that starts with clarity
            </p>
            <h2 className="mt-4 font-heading text-4xl leading-tight tracking-[-0.03em] text-foreground sm:text-5xl">
              Less uncertainty around every appointment.
            </h2>
            <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              Good healthcare coordination should feel calm, transparent, and
              respectful of your time. CareSync is shaped around three
              practical commitments.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {principles.map((principle) => {
              const Icon = principle.icon;
              return (
                <article
                  key={principle.title}
                  className="flex h-full flex-col rounded-[1.75rem] border border-border bg-card p-6 shadow-sm shadow-black/[0.04] dark:shadow-black/40 sm:p-7"
                >
                  <span className="grid size-12 place-items-center rounded-2xl bg-accent/70 text-primary">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-6 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground">
                    {principle.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-muted-foreground">
                    {principle.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="scroll-mt-24 bg-primary py-20 text-primary-foreground dark:bg-secondary/30 dark:text-foreground sm:py-24"
      >
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.14em] text-primary-foreground uppercase dark:text-primary">
                How it works
              </p>
              <h2 className="mt-4 font-heading text-4xl leading-tight tracking-[-0.03em] sm:text-5xl">
                Four clear steps from search to follow-up.
              </h2>
            </div>
            <p className="max-w-md text-sm leading-7 text-primary-foreground dark:text-muted-foreground">
              Each step is designed to answer one question: what happens next?
              No surprise status changes and no unclear payment state.
            </p>
          </div>

          <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <li
                  key={step.number}
                  className="flex h-full flex-col rounded-[1.6rem] border border-primary-foreground/12 bg-primary-foreground/[0.075] p-5 backdrop-blur-sm dark:border-border dark:bg-card sm:p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-heading text-3xl text-primary-foreground dark:text-primary">
                      {step.number}
                    </span>
                    <span className="grid size-10 place-items-center rounded-full bg-primary-foreground/12 dark:bg-accent/70 dark:text-primary">
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                  </div>
                  <h3 className="mt-8 text-lg font-semibold tracking-[-0.01em]">
                    {step.label}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-primary-foreground dark:text-muted-foreground">
                    {step.description}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <MetricsSection />
      <TestimonialsSection />
      <QuickLinksSection />

      <section id="our-approach" className="scroll-mt-24 py-20 sm:py-24">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-16">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              Our approach
            </p>
            <h2 className="mt-4 font-heading text-4xl leading-tight tracking-[-0.03em] text-foreground sm:text-5xl">
              Safety and transparency are part of the experience.
            </h2>
            <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
              CareSync is not a replacement for clinical judgment or emergency
              care. It is a thoughtful layer around the practical work of
              finding and following through with a specialist.
            </p>

            <ul className="mt-8 space-y-4">
              {[
                "Doctor credentials are reviewed separately from display badges.",
                "Only approved, active, non-suspended doctors can accept bookings.",
                "Payment confirmation comes from verified payment status, never a redirect.",
                "Private clinical documents are limited to the people involved in the appointment.",
              ].map((point) => (
                <li key={point} className="flex gap-3 text-sm leading-6 text-foreground">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <Check className="size-3" aria-hidden="true" />
                  </span>
                  {point}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative">
            <div
              className="absolute -inset-3 -z-10 rounded-[2.25rem] bg-accent/40"
              aria-hidden="true"
            />
            <div className="rounded-[2rem] border border-border bg-card p-6 shadow-sm shadow-black/[0.05] dark:shadow-black/40 sm:p-8">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground">
                  <ShieldCheck className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold text-foreground">
                    Built for responsible care
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Privacy and integrity by default
                  </p>
                </div>
              </div>

              <div className="mt-7 grid gap-3">
                <div className="rounded-2xl bg-secondary/60 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <ClipboardList className="size-4 text-primary" aria-hidden="true" />
                    Clear appointment lifecycle
                  </div>
                  <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                    Pending, Confirmed, In-Progress, Completed, or Cancelled —
                    each status means something specific.
                  </p>
                </div>
                <div className="rounded-2xl bg-secondary/60 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Sparkles className="size-4 text-primary" aria-hidden="true" />
                    Guidance without overreach
                  </div>
                  <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                    The AI Health Assistant is designed for initial guidance,
                    never diagnosis or prescriptions.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="pb-20 sm:pb-24">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="relative overflow-hidden rounded-[2rem] border border-border bg-secondary/65 px-6 py-10 sm:px-10 sm:py-12">
            <div
              className="pointer-events-none absolute -top-20 -right-16 size-64 rounded-full bg-accent/80 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="font-heading text-3xl leading-tight tracking-[-0.025em] text-foreground sm:text-4xl">
                  Care should feel like a clear next step.
                </p>
                <p className="mt-3 text-sm leading-7 text-muted-foreground sm:text-base">
                  Return to the four-step journey whenever you want to see how
                  CareSync brings an appointment together.
                </p>
              </div>
              <Button asChild size="lg" className="w-full sm:w-fit">
                <Link href="/#how-it-works">
                  Review the four steps
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
