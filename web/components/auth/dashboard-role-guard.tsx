"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { dashboardPathForRole } from "@/lib/auth-redirect";
import type { UserRole } from "@/lib/auth-types";

export function DashboardRoleGuard({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: React.ReactNode;
}) {
  const { status, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      const next = dashboardPathForRole(allowedRole);
      router.replace(`/login?next=${encodeURIComponent(next)}`);
      return;
    }

    if (status === "authenticated" && user && user.role !== allowedRole) {
      router.replace(dashboardPathForRole(user.role));
    }
  }, [status, user, allowedRole, router]);

  if (status === "loading") {
    return (
      <div role="status" className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Checking your account...
      </div>
    );
  }

  if (status === "unauthenticated" || !user || user.role !== allowedRole) {
    return (
      <div role="status" className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-16 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Redirecting to your dashboard...
      </div>
    );
  }

  return <>{children}</>;
}
