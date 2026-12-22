"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, HeartPulse, Loader2, MapPin } from "lucide-react";

import { Button } from "@/components/ui/button";
import { apiRequest, getApiErrorMessage } from "@/lib/api";

type Department = { id: string; name: string; slug: string; description: string | null; active: boolean };
type Clinic = { name: string; city: string | null; demo: boolean; doctorCount: number };

export function ClinicsDirectory() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [depRes, clinicRes] = await Promise.all([
          apiRequest<{ departments: Department[] }>("/api/departments"),
          apiRequest<{ clinics: Clinic[] }>("/api/public/clinics"),
        ]);
        if (!cancelled) {
          setDepartments(depRes.departments.filter((d) => d.active));
          setClinics(clinicRes.clinics);
        }
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Could not load clinics and departments."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <div className="space-y-10">
      {loading ? (
        <div className="flex items-center gap-2 rounded-[2rem] border border-border bg-card p-8 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading departments...</div>
      ) : error ? (
        <div className="rounded-[2rem] border border-destructive/25 bg-destructive/10 p-6 text-sm text-destructive">{error}</div>
      ) : (
        <>
          <section aria-labelledby="departments-heading">
            <h2 id="departments-heading" className="font-heading text-3xl tracking-[-0.02em] text-foreground">Departments</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {departments.map((department) => (
                <article key={department.id} className="flex h-full flex-col rounded-[1.75rem] border border-border bg-card p-6 shadow-sm">
                  <span className="grid size-12 place-items-center rounded-2xl bg-accent/70 text-primary"><HeartPulse className="size-5" aria-hidden="true" /></span>
                  <h3 className="mt-5 font-heading text-2xl tracking-[-0.02em] text-foreground">{department.name}</h3>
                  <p className="mt-2 text-sm leading-7 text-muted-foreground">{department.description || "Specialist care and consultations for this department."}</p>
                  <div className="mt-auto pt-6">
                    <Button asChild variant="outline" className="w-full">
                      <Link href={`/find-specialists?department=${encodeURIComponent(department.name)}`}>Find specialists</Link>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="clinics-heading">
            <div className="flex items-start gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground"><Building2 className="size-5" aria-hidden="true" /></span>
              <div>
                <h2 id="clinics-heading" className="font-heading text-3xl tracking-[-0.02em] text-foreground">Clinic affiliations</h2>
                <p className="mt-2 max-w-2xl text-sm leading-7 text-muted-foreground">Clinics listed by verified doctors on CareSync. Demo clinics are fictional and clearly labeled.</p>
              </div>
            </div>
            {clinics.length === 0 ? (
              <div className="mt-6 rounded-[2rem] border border-dashed border-border bg-card p-8 text-sm text-muted-foreground">No clinic affiliations listed yet.</div>
            ) : (
              <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {clinics.map((clinic) => (
                  <article key={clinic.name} className="rounded-[1.75rem] border border-border bg-card p-6 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-heading text-xl tracking-[-0.02em] text-foreground">{clinic.name}</h3>
                      {clinic.demo ? <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-700 dark:text-amber-300">Demo data</span> : null}
                    </div>
                    <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="size-4" aria-hidden="true" />{clinic.city || "Location not listed"}</p>
                    <p className="mt-2 text-sm text-muted-foreground">{clinic.doctorCount} doctor{clinic.doctorCount === 1 ? "" : "s"} listed</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
