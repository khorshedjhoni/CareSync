"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { AvatarCard } from "@/components/profile/avatar-card";
import { ProfileDetailsForm } from "@/components/profile/profile-details-form";
import { ROLE_LABELS, type AuthUser } from "@/lib/auth-types";
import { cn } from "@/lib/utils";

function AccountSummary({ user }: { user: AuthUser }) {
  return (
    <section
      aria-labelledby="account-summary-title"
      className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)]"
    >
      <h2
        id="account-summary-title"
        className="font-heading text-xl leading-tight tracking-[-0.02em] text-foreground"
      >
        Account overview
      </h2>
      <dl className="mt-4 space-y-3 text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="text-muted-foreground">Account type</dt>
          <dd className="font-semibold text-foreground">
            {ROLE_LABELS[user.role]}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="text-muted-foreground">Account status</dt>
          <dd>
            <span
              className={cn(
                "inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
                user.accountStatus === "Active"
                  ? "bg-primary/10 text-primary"
                  : "bg-destructive/10 text-destructive",
              )}
            >
              {user.accountStatus}
            </span>
          </dd>
        </div>
      </dl>
      <p className="mt-4 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
        Account type, status, and permissions are managed by CareSync and
        cannot be changed from your profile.
      </p>
    </section>
  );
}

export function ProfileManager() {
  const { user, status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "unauthenticated") {
      router.replace("/login");
    }
  }, [status, router]);

  if (status === "loading") {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-12 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Loading your profile…
      </div>
    );
  }

  if (status !== "authenticated" || !user) {
    return (
      <div
        role="status"
        className="flex items-center justify-center gap-2.5 rounded-[2rem] border border-border bg-card px-6 py-12 text-sm text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Redirecting you to sign in…
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
      <div className="space-y-6">
        <AvatarCard user={user} />
        <AccountSummary user={user} />
      </div>
      <ProfileDetailsForm user={user} />
    </div>
  );
}
