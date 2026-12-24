"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { dashboardTone } from "@/components/dashboard/dashboard-section";
import { DoctorQueueWorkspace } from "@/components/doctor-dashboard/doctor-queue-workspace";
import { DoctorFeedbackWorkspace } from "@/components/doctor-dashboard/doctor-feedback-workspace";
import { DoctorAnalyticsWorkspace } from "@/components/doctor-dashboard/doctor-analytics-workspace";
import { DoctorSlotsWorkspace } from "@/components/doctor-dashboard/doctor-slots-workspace";
import { DoctorVerificationWorkspace } from "@/components/doctor-verification/verification-workspace";
import { Button } from "@/components/ui/button";
import { apiRequest, getApiErrorMessage } from "@/lib/api";
import { dashboardPathForRole } from "@/lib/auth-redirect";
import type { DoctorApplication } from "@/lib/doctor-verification-types";

export function OperatorDashboard() {
  const { user, status } = useAuth();
  const router = useRouter();

  const [application, setApplication] = useState<DoctorApplication | null | undefined>(
    undefined,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchApplication = useCallback(async () => {
    const data = await apiRequest<{ application: DoctorApplication | null }>(
      "/api/doctor/application",
    );
    return data.application;
  }, []);

  const refreshApplication = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setApplication(await fetchApplication());
    } catch (error) {
      setLoadError(
        getApiErrorMessage(
          error,
          "We couldn't load your doctor workflow. Please try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [fetchApplication]);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login?next=%2Fdashboard%2Foperator");
      return;
    }

    if (status === "authenticated" && user && user.role !== "DOCTOR") {
      router.replace(dashboardPathForRole(user.role));
      return;
    }

    if (status !== "authenticated" || user?.role !== "DOCTOR") {
      return;
    }

    let cancelled = false;
    fetchApplication()
      .then((nextApplication) => {
        if (cancelled) {
          return;
        }
        setApplication(nextApplication);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }
        setLoadError(
          getApiErrorMessage(
            error,
            "We couldn't load your doctor workflow. Please try again.",
          ),
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [status, user, router, fetchApplication]);

  if (status === "loading") {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-12 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Checking your account...
      </div>
    );
  }

  if (status === "unauthenticated") {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-12 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Redirecting you to sign in...
      </div>
    );
  }

  if (!user || user.role !== "DOCTOR") {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-12 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Redirecting to your dashboard...
      </div>
    );
  }

  if (loading) {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-12 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading your doctor workspace...
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="rounded-[2rem] border border-destructive/25 bg-destructive/10 px-6 py-8 text-center text-sm leading-6 text-destructive"
      >
        <p>{loadError}</p>
        <Button
          type="button"
          variant="outline"
          className="mt-4 bg-background/70"
          onClick={() => {
            void refreshApplication();
          }}
        >
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      </div>
    );
  }

  if (application?.status === "Approved") {
    const workspaces = [
      { key: "queue", node: <DoctorQueueWorkspace tone={dashboardTone(0)} /> },
      { key: "analytics", node: <DoctorAnalyticsWorkspace tone={dashboardTone(1)} /> },
      { key: "feedback", node: <DoctorFeedbackWorkspace tone={dashboardTone(2)} /> },
      { key: "slots", node: <DoctorSlotsWorkspace application={application} tone={dashboardTone(3)} /> },
    ];

    return (
      <div className="space-y-6">
        {workspaces.map((workspace) => (
          <div key={workspace.key}>{workspace.node}</div>
        ))}
      </div>
    );
  }

  return <DoctorVerificationWorkspace tone={dashboardTone(0)} />;
}


