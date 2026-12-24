"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Building2, Info, Loader2, Mail, MapPin, Quote, Star, Stethoscope, User } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { apiRequest, getApiErrorMessage } from "@/lib/api";
import { formatBdtFromMinor } from "@/lib/slot-types";

type TopRatedDoctor = {
  id: string;
  professionalName: string;
  specialty: string;
  city: string | null;
  clinicAffiliation: string | null;
  modes: Array<"In-Person" | "Online">;
  averageRating: number | null;
  reviewCount: number;
  lowestOpenSlotFeeMinor: number | null;
  bayesianScore: number;
  demo?: boolean;
};

type Metrics = {
  totalDoctors: number;
  totalPatients: number;
  totalAppointments: number;
  totalCompletedConsultations: number;
  averageRating: number | null;
  includesDemoData: boolean;
};

type Testimonial = {
  id: string;
  patientName: string;
  doctorName: string;
  doctorSpecialty: string;
  rating: number;
  comment: string;
  createdAt: string;
  demo: boolean;
};

type Department = { id: string; name: string; slug: string; description: string | null; active: boolean };

export function TopRatedDoctorsSection() {
  const [data, setData] = useState<{ doctors: TopRatedDoctor[]; minimumReviewThreshold: number; includesDemoData: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiRequest<{ doctors: TopRatedDoctor[]; minimumReviewThreshold: number; includesDemoData: boolean }>("/api/doctors/top-rated?limit=6");
        if (!cancelled) setData(res);
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Could not load top-rated doctors."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <section className="py-20 sm:py-24" aria-labelledby="top-rated-title">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Top-rated doctors</p>
            <h2 id="top-rated-title" className="mt-4 font-heading text-4xl leading-tight tracking-[-0.03em] text-foreground sm:text-5xl">Trusted specialists, rated by real visits.</h2>
            <p className="mt-5 text-base leading-7 text-muted-foreground">Rankings use real review ratings and counts. Doctors need at least {data?.minimumReviewThreshold ?? 3} reviews to appear here.</p>
            {data?.includesDemoData ? <p className="mt-3 inline-flex rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-800 dark:text-amber-300">Includes demo data</p> : null}
          </div>
          <Button asChild variant="outline"><Link href="/find-specialists?sort=rating">View all specialists</Link></Button>
        </div>

        {loading ? <div className="mt-10 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading top-rated doctors...</div> : error ? <div className="mt-10 rounded-2xl border border-destructive/25 bg-destructive/10 p-4 text-sm text-destructive">{error}</div> : !data || data.doctors.length === 0 ? <div className="mt-10 rounded-[2rem] border border-dashed border-border bg-card p-8 text-sm text-muted-foreground">No top-rated doctors yet. Doctors appear here after receiving enough real reviews.</div> : (
          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {data.doctors.map((doctor) => (
              <article key={doctor.id} className="flex h-full flex-col rounded-[1.75rem] border border-border bg-card p-6 shadow-sm">
                <p className="font-heading text-2xl tracking-[-0.02em] text-foreground">{doctor.professionalName}</p>
                <p className="mt-1 text-sm text-muted-foreground">{doctor.specialty}</p>
                {doctor.demo ? <p className="mt-2 inline-flex rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-300">Demo data</p> : null}
                <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2"><Star className="size-4 text-primary" aria-hidden="true" />{doctor.averageRating?.toFixed(2)} ({doctor.reviewCount} reviews)</p>
                  <p className="flex items-center gap-2"><MapPin className="size-4" aria-hidden="true" />{doctor.city || "Location not listed"}</p>
                  <p className="flex items-center gap-2"><Stethoscope className="size-4" aria-hidden="true" />{doctor.modes.length ? doctor.modes.join(" · ") : "Modes not listed"}</p>
                  <p>{doctor.lowestOpenSlotFeeMinor !== null ? `From ${formatBdtFromMinor(doctor.lowestOpenSlotFeeMinor)}` : "Check availability for fees"}</p>
                </div>
                <div className="mt-auto pt-6">
                  <Button asChild className="w-full"><Link href={`/doctors/${encodeURIComponent(doctor.id)}`}>View profile & book</Link></Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function DepartmentsSection() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiRequest<{ departments: Department[] }>("/api/departments");
        if (!cancelled) setDepartments(res.departments.filter((d) => d.active).slice(0, 6));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);
  return (
    <section className="border-y border-border/70 bg-secondary/30 py-20 sm:py-24" aria-labelledby="departments-title">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Departments</p>
          <h2 id="departments-title" className="mt-4 font-heading text-4xl leading-tight tracking-[-0.03em] text-foreground sm:text-5xl">Browse care by specialty.</h2>
        </div>
        {loading ? <div className="mt-10 text-sm text-muted-foreground">Loading departments...</div> : (
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {departments.map((d) => (
              <Link key={d.id} href={`/find-specialists?department=${encodeURIComponent(d.name)}`} className="group rounded-[1.5rem] border border-border bg-card p-6 transition-colors hover:border-primary/30">
                <div className="flex items-center justify-between gap-3">
                  <span className="grid size-11 place-items-center rounded-2xl bg-accent/70 text-primary"><Building2 className="size-5" aria-hidden="true" /></span>
                  <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </div>
                <h3 className="mt-5 font-heading text-2xl tracking-[-0.02em] text-foreground">{d.name}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{d.description || "Find available specialists in this department."}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export function MetricsSection() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiRequest<{ metrics: Metrics }>("/api/public/metrics");
        if (!cancelled) setMetrics(res.metrics);
      } catch { /* no fake fallback */ }
    })();
    return () => { cancelled = true; };
  }, []);
  if (!metrics) return null;
  const items = [
    { label: "Verified doctors", value: String(metrics.totalDoctors) },
    { label: "Registered patients", value: String(metrics.totalPatients) },
    { label: "Appointments booked", value: String(metrics.totalAppointments) },
    { label: "Completed consultations", value: String(metrics.totalCompletedConsultations) },
  ];
  return (
    <section className="py-20 sm:py-24" aria-labelledby="metrics-title">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Platform snapshot</p>
          <h2 id="metrics-title" className="mt-4 font-heading text-4xl leading-tight tracking-[-0.03em] text-foreground sm:text-5xl">Real numbers from the platform.</h2>
          {metrics.includesDemoData ? <p className="mt-3 inline-flex rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-800 dark:text-amber-300">Includes demo data</p> : null}
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => (
            <div key={item.label} className="rounded-[1.5rem] border border-border bg-card p-6">
              <p className="font-heading text-4xl tracking-[-0.03em] text-foreground">{item.value}</p>
              <p className="mt-2 text-sm text-muted-foreground">{item.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TestimonialsSection() {
  const [data, setData] = useState<{ testimonials: Testimonial[]; includesDemoData: boolean } | null>(null);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiRequest<{ testimonials: Testimonial[]; includesDemoData: boolean }>("/api/public/testimonials?limit=10");
        if (!cancelled) setData(res);
      } catch { /* no fake fallback */ }
    })();
    return () => { cancelled = true; };
  }, []);

  const testimonials = data?.testimonials ?? [];
  const current = testimonials[index % Math.max(1, testimonials.length)];

  return (
    <section className="border-y border-border/70 bg-secondary/30 py-20 sm:py-24" aria-labelledby="testimonials-title">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="flex items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Patient feedback</p>
            <h2 id="testimonials-title" className="mt-4 font-heading text-4xl leading-tight tracking-[-0.03em] text-foreground sm:text-5xl">What patients shared after real visits.</h2>
            {data?.includesDemoData ? <p className="mt-3 inline-flex rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-800 dark:text-amber-300">Includes demo data</p> : null}
          </div>
          {testimonials.length > 1 ? (
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIndex((i) => (i - 1 + testimonials.length) % testimonials.length)}>Previous</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setIndex((i) => (i + 1) % testimonials.length)}>Next</Button>
            </div>
          ) : null}
        </div>

        {!data ? <div className="mt-10 text-sm text-muted-foreground">Loading feedback...</div> : testimonials.length === 0 || !current ? <div className="mt-10 rounded-[2rem] border border-dashed border-border bg-card p-8 text-sm text-muted-foreground">No patient testimonials are available yet. Reviews from completed visits will appear here.</div> : (
          <article className="mt-10 rounded-[2rem] border border-border bg-card p-8 shadow-sm">
            <Quote className="size-8 text-primary/40" aria-hidden="true" />
            <p className="mt-4 max-w-3xl text-lg leading-8 text-foreground">“{current.comment}”</p>
            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{current.patientName}</span>
              <span>·</span>
              <span>{current.doctorName} ({current.doctorSpecialty})</span>
              <span>·</span>
              <span>{current.rating}/5</span>
              {current.demo ? <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-800 dark:text-amber-300">Demo</span> : null}
            </div>
          </article>
        )}
      </div>
    </section>
  );
}

export function QuickLinksSection() {
  const { status } = useAuth();
  const profileHref = status === "authenticated" ? "/profile" : "/login?next=%2Fprofile";

  const links = [
    {
      title: "Find Specialists",
      description: "Search & book doctors",
      href: "/find-specialists",
      icon: Stethoscope,
    },
    {
      title: "About Us",
      description: "Our mission & vision",
      href: "/about",
      icon: Info,
    },
    {
      title: "Contact",
      description: "Get in touch",
      href: "/contact",
      icon: Mail,
    },
    {
      title: "My Profile",
      description: "Manage your account",
      href: profileHref,
      icon: User,
    },
  ] as const;

  return (
    <section className="py-8 sm:py-10" aria-labelledby="quick-links-title">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Quick links</p>
          <h2 id="quick-links-title" className="mt-2 font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground sm:text-3xl">
            Explore CareSync
          </h2>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                href={item.href}
                className="group flex h-full flex-col items-center justify-center rounded-2xl border border-border bg-card p-4 text-center shadow-sm shadow-black/[0.04] dark:shadow-black/40 transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-accent/70 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <span className="mt-3 block text-sm font-semibold leading-tight tracking-[-0.01em] text-foreground sm:text-base">
                  {item.title}
                </span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  {item.description}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
