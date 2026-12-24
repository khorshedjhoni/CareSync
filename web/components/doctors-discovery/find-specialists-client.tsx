"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2, MapPin, Search, Stethoscope } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { apiRequest, getApiErrorMessage } from "@/lib/api";
import { formatBdtFromMinor } from "@/lib/slot-types";

type DoctorCard = {
  id: string;
  professionalName: string;
  specialty: string;
  city: string | null;
  clinicAffiliation: string | null;
  modes: Array<"In-Person" | "Online">;
  badgeStatus: "Granted" | "NotGranted";
  averageRating: number | null;
  reviewCount: number;
  lowestOpenSlotFeeMinor: number | null;
  demo?: boolean;
};
type Result = { doctors: DoctorCard[]; pagination: { page: number; limit: number; total: number; totalPages: number }; includesDemoData: boolean };

const SORTS = [
  { value: "rating", label: "Top rated" },
  { value: "name", label: "Name" },
  { value: "fee_low", label: "Lowest fee" },
  { value: "fee_high", label: "Highest fee" },
] as const;

export function FindSpecialistsClient() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [departments, setDepartments] = useState<Array<{ id: string; name: string; slug: string; active: boolean }>>([]);
  const [conditions, setConditions] = useState<Array<{ id: string; name: string; slug: string; active: boolean }>>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [q, setQ] = useState(searchParams.get("q") ?? "");
  const [department, setDepartment] = useState(searchParams.get("department") ?? "");
  const [condition, setCondition] = useState(searchParams.get("condition") ?? "");
  const [city, setCity] = useState(searchParams.get("city") ?? "");
  const [minFee, setMinFee] = useState(searchParams.get("minFee") ?? "");
  const [maxFee, setMaxFee] = useState(searchParams.get("maxFee") ?? "");
  const [mode, setMode] = useState(searchParams.get("mode") ?? "");
  const [sort, setSort] = useState(searchParams.get("sort") ?? "rating");
  const page = Math.max(1, Number(searchParams.get("page") ?? "1") || 1);

  useEffect(() => {
    void (async () => {
      try {
        const [d, c] = await Promise.all([
          apiRequest<{ departments: Array<{ id: string; name: string; slug: string; active: boolean }> }>("/api/departments"),
          apiRequest<{ conditions: Array<{ id: string; name: string; slug: string; active: boolean }> }>("/api/conditions"),
        ]);
        setDepartments(d.departments.filter((x) => x.active));
        setConditions(c.conditions.filter((x) => x.active));
      } catch { /* filters still usable */ }
    })();
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        const qp = searchParams;
        for (const key of ["q","department","condition","city","minFee","maxFee","mode","sort","page"]) {
          const v = qp.get(key);
          if (v) params.set(key, v);
        }
        if (!params.get("limit")) params.set("limit", "12");
        const data = await apiRequest<Result>(`/api/doctors?${params.toString()}`);
        if (!cancelled) setResult(data);
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Could not load specialists."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => { cancelled = true; };
  }, [searchParams]);

  function applyFilters(nextPage = 1) {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (department) params.set("department", department);
    if (condition) params.set("condition", condition);
    if (city.trim()) params.set("city", city.trim());
    if (minFee.trim()) params.set("minFee", minFee.trim());
    if (maxFee.trim()) params.set("maxFee", maxFee.trim());
    if (mode) params.set("mode", mode);
    if (sort) params.set("sort", sort);
    params.set("page", String(nextPage));
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      <form className="rounded-[2rem] border border-border bg-card p-5 sm:p-6" onSubmit={(e) => { e.preventDefault(); applyFilters(1); }}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1.5 text-sm"><span className="font-medium text-foreground">Doctor name</span><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" /></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium text-foreground">Department</span>
            <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">All departments</option>
              {departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
            </select>
          </label>
          <label className="space-y-1.5 text-sm"><span className="font-medium text-foreground">Condition</span>
            <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={condition} onChange={(e) => setCondition(e.target.value)}>
              <option value="">All conditions</option>
              {conditions.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </select>
          </label>
          <label className="space-y-1.5 text-sm"><span className="font-medium text-foreground">City / location</span><Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Dhaka" /></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium text-foreground">Min fee (BDT)</span><Input value={minFee} onChange={(e) => setMinFee(e.target.value)} inputMode="numeric" placeholder="0" /></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium text-foreground">Max fee (BDT)</span><Input value={maxFee} onChange={(e) => setMaxFee(e.target.value)} inputMode="numeric" placeholder="5000" /></label>
          <label className="space-y-1.5 text-sm"><span className="font-medium text-foreground">Consultation mode</span>
            <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="">Any mode</option>
              <option value="In-Person">In-Person</option>
              <option value="Online">Online</option>
            </select>
          </label>
          <label className="space-y-1.5 text-sm"><span className="font-medium text-foreground">Sort by</span>
            <select className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={sort} onChange={(e) => setSort(e.target.value)}>
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button type="submit"><Search className="size-4" aria-hidden="true" />Search</Button>
          <Button type="button" variant="outline" onClick={() => { setQ(""); setDepartment(""); setCondition(""); setCity(""); setMinFee(""); setMaxFee(""); setMode(""); setSort("rating"); router.push(pathname); }}>Clear</Button>
        </div>
      </form>

      {loading ? (
        <div className="flex items-center gap-2 rounded-[2rem] border border-border bg-card p-8 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" aria-hidden="true" />Loading specialists...</div>
      ) : error ? (
        <div className="rounded-[2rem] border border-destructive/25 bg-destructive/10 p-6 text-sm text-destructive">{error}</div>
      ) : !result || result.doctors.length === 0 ? (
        <div className="rounded-[2rem] border border-dashed border-border bg-card p-10 text-center">
          <p className="font-semibold text-foreground">No specialists found</p>
          <p className="mt-2 text-sm text-muted-foreground">Try adjusting filters or clearing your search.</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{result.pagination.total} specialist{result.pagination.total === 1 ? "" : "s"} found.</p>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {result.doctors.map((doctor) => (
              <article key={doctor.id} className="flex h-full flex-col rounded-[1.75rem] border border-border bg-card p-6 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-heading text-2xl tracking-[-0.02em] text-foreground">{doctor.professionalName}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{doctor.specialty}</p>
                  </div>
                  {doctor.badgeStatus === "Granted" ? <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-primary">Verified badge</span> : null}
                  {doctor.demo ? <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-300">Demo data</span> : null}
                </div>
                <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                  <p className="flex items-center gap-2"><MapPin className="size-4" aria-hidden="true" />{doctor.city || "Location not listed"}</p>
                  <p className="flex items-center gap-2"><Stethoscope className="size-4" aria-hidden="true" />{doctor.modes.length ? doctor.modes.join(" · ") : "Consultation modes not listed"}</p>
                  <p>{doctor.lowestOpenSlotFeeMinor !== null ? `From ${formatBdtFromMinor(doctor.lowestOpenSlotFeeMinor)}` : "No open slots right now"}</p>
                  <p>{doctor.reviewCount > 0 ? `Rating ${doctor.averageRating?.toFixed(2)} (${doctor.reviewCount} review${doctor.reviewCount === 1 ? "" : "s"})` : "No reviews yet"}</p>
                </div>
                <div className="mt-auto pt-6">
                  <Button asChild className="w-full">
                    <Link href={`/doctors/${encodeURIComponent(doctor.id)}`}>View profile & book</Link>
                  </Button>
                </div>
              </article>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Page {result.pagination.page} of {result.pagination.totalPages}</p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => applyFilters(page - 1)}>Previous</Button>
              <Button type="button" variant="outline" size="sm" disabled={page >= result.pagination.totalPages} onClick={() => applyFilters(page + 1)}>Next</Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
