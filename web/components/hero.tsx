"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";
import {
  ArrowRight,
  CalendarCheck2,
  CircleCheckBig,
  CreditCard,
  Search,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const containerVariants: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.09,
      delayChildren: 0.05,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: "easeOut" },
  },
};

const journey = [
  {
    icon: Stethoscope,
    title: "Find the right expertise",
    detail: "Explore specialists by department, condition, and location.",
  },
  {
    icon: CalendarCheck2,
    title: "Choose a time that works",
    detail: "See clear availability before you commit.",
  },
  {
    icon: CreditCard,
    title: "Pay with confidence",
    detail: "A booking confirms only after payment is verified.",
  },
  {
    icon: CircleCheckBig,
    title: "Continue your care",
    detail: "Keep appointments and follow-up documents together.",
  },
];

export function Hero() {
  const prefersReducedMotion = useReducedMotion();
  const initial = prefersReducedMotion ? false : "hidden";
  const [specialty, setSpecialty] = useState("");
  const [city, setCity] = useState("");

  return (
    <section className="relative isolate overflow-hidden border-b border-border">
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(135deg,var(--background)_20%,color-mix(in_oklch,var(--accent)_50%,var(--background))_100%)]"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-32 right-[-8rem] -z-10 size-[34rem] rounded-full bg-accent/65 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-[-16rem] left-[-12rem] -z-10 size-[30rem] rounded-full bg-secondary/80 blur-3xl"
        aria-hidden="true"
      />

      <div className="mx-auto grid w-full max-w-6xl gap-14 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-16 lg:py-28">
        <motion.div
          variants={containerVariants}
          initial={initial}
          animate="show"
        >
          <motion.div variants={itemVariants}>
            <p className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-background/70 px-3.5 py-1.5 text-xs font-semibold tracking-[0.11em] text-primary uppercase shadow-sm shadow-primary/5 backdrop-blur">
              <span
                className="size-1.5 rounded-full bg-primary"
                aria-hidden="true"
              />
              Specialist care, thoughtfully connected
            </p>
          </motion.div>

          <motion.h1
            variants={itemVariants}
            className="mt-6 max-w-[12ch] font-heading text-5xl leading-[0.98] tracking-[-0.035em] text-foreground sm:text-6xl lg:text-[4.7rem]"
          >
            A calmer path to specialist care.
          </motion.h1>

          <motion.p
            variants={itemVariants}
            className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8"
          >
            CareSync brings doctor discovery, clear appointment times, secure
            payment, and follow-up records into one considered experience — so
            you can focus on the next step, not the logistics.
          </motion.p>

          <motion.div
            variants={itemVariants}
            className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <Button asChild size="lg">
              <Link href="/find-specialists">
                Find a specialist
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/#how-it-works">See how it works</Link>
            </Button>
          </motion.div>

          <motion.form
            variants={itemVariants}
            className="mt-8 grid gap-3 rounded-[1.5rem] border border-border/80 bg-card/80 p-4 shadow-sm backdrop-blur sm:grid-cols-[1fr_1fr_auto]"
            action="/find-specialists"
            role="search"
          >
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-foreground">Specialty or department</span>
              <Input name="department" value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="e.g. Cardiology" />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="font-medium text-foreground">City / location</span>
              <Input name="city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Dhaka" />
            </label>
            <div className="flex items-end">
              <Button type="submit" className="w-full sm:w-auto">
                <Search className="size-4" aria-hidden="true" />
                Search
              </Button>
            </div>
          </motion.form>

          <motion.div
            variants={itemVariants}
            className="mt-8 flex items-center gap-3 text-sm text-muted-foreground"
          >
            <span className="flex size-9 items-center justify-center rounded-full bg-primary/10 text-primary">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
            <p className="max-w-md leading-6">
              Designed around verified doctor profiles, protected records, and
              payment confirmation you can trust.
            </p>
          </motion.div>
        </motion.div>

        <motion.div
          variants={itemVariants}
          initial={initial}
          animate="show"
          className="relative mx-auto w-full max-w-lg lg:mx-0"
        >
          <div
            className="absolute -top-5 -left-5 h-24 w-24 rounded-[2rem] border border-primary/10 bg-background/45 backdrop-blur-sm"
            aria-hidden="true"
          />
          <div
            className="absolute -right-6 -bottom-7 h-32 w-32 rounded-full border border-primary/10 bg-accent/45"
            aria-hidden="true"
          />

          <div className="relative rounded-[2rem] border border-border/90 bg-card/95 p-5 shadow-[0_30px_80px_-35px_color-mix(in_oklch,var(--shadow-color)_35%,transparent)] backdrop-blur sm:p-7">
            <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
              <div>
                <p className="text-xs font-semibold tracking-[0.13em] text-primary uppercase">
                  The CareSync path
                </p>
                <h2 className="mt-2 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground sm:text-[1.75rem]">
                  One clear place for your next step.
                </h2>
              </div>
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground">
                <CalendarCheck2 className="size-4.5" aria-hidden="true" />
              </span>
            </div>

            <ul className="mt-2 divide-y divide-border/75">
              {journey.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li key={step.title} className="flex gap-4 py-4">
                    <div className="relative flex flex-col items-center">
                      <span className="grid size-10 place-items-center rounded-2xl bg-secondary text-primary">
                        <Icon className="size-4.5" aria-hidden="true" />
                      </span>
                      {index < journey.length - 1 && (
                        <span
                          className="mt-1 h-full w-px bg-border"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="pb-0.5">
                      <p className="font-semibold text-foreground">
                        {step.title}
                      </p>
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        {step.detail}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="relative -mt-3 ml-5 inline-flex items-center gap-2 rounded-2xl border border-primary/10 bg-primary px-4 py-3 text-sm font-medium text-primary-foreground shadow-lg shadow-primary/15 sm:ml-8">
            <CircleCheckBig className="size-4" aria-hidden="true" />
            Built for clarity at every step
          </div>
        </motion.div>
      </div>
    </section>
  );
}
