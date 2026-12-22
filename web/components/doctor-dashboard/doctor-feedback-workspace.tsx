"use client";

import { useEffect, useState } from "react";
import { Loader2, MessageSquareText, Star } from "lucide-react";

import { apiRequest, getApiErrorMessage } from "@/lib/api";
import type { Review } from "@/lib/clinical-types";

type FeedbackResponse = { reviews: Review[]; averageRating: number | null; totalReviews: number };

export function DoctorFeedbackWorkspace() {
  const [data, setData] = useState<FeedbackResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiRequest<FeedbackResponse>("/api/doctor/reviews");
        if (!cancelled) setData(res);
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Could not load patient feedback."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="rounded-[2rem] border border-border bg-card p-6 sm:p-8">
      <div className="flex items-center gap-2">
        <MessageSquareText className="size-5 text-primary" aria-hidden="true" />
        <h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">Patient feedback</h2>
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">Reviews from your completed appointments.</p>

      {loading ? (
        <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Loading feedback...
        </div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</div>
      ) : !data || data.totalReviews === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">No patient reviews yet.</div>
      ) : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-background/60 p-4">
              <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Average rating</p>
              <p className="mt-2 flex items-center gap-2 font-heading text-2xl text-foreground">
                <Star className="size-5 text-primary" aria-hidden="true" />
                {data.averageRating?.toFixed(2) ?? "—"}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-background/60 p-4">
              <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Total reviews</p>
              <p className="mt-2 font-heading text-2xl text-foreground">{data.totalReviews}</p>
            </div>
          </div>
          <div className="mt-6 grid gap-4">
            {data.reviews.map((review) => (
              <article key={review.id} className="rounded-2xl border border-border bg-background/60 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-foreground">{review.patientName ?? "Patient"}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{new Date(review.createdAt).toLocaleString()}</p>
                  </div>
                  <p className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                    <Star className="size-3.5" aria-hidden="true" />
                    {review.rating}/5
                  </p>
                </div>
                {review.comment && <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-foreground">{review.comment}</p>}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
