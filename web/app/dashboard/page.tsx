import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { dashboardPathForRole } from "@/lib/auth-redirect";
import type { UserRole } from "@/lib/auth-types";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Open the dashboard for your CareSync account.",
};

export const dynamic = "force-dynamic";

function isUserRole(value: unknown): value is UserRole {
  return value === "PATIENT" || value === "DOCTOR" || value === "ADMIN";
}

function getApiOrigin(): string {
  return (process.env.API_URL ?? "http://localhost:4000").replace(/\/+$/, "");
}

export default async function DashboardRedirectPage() {
  const cookieHeader = (await headers()).get("cookie");
  let destination = "/login?next=%2Fdashboard";

  if (cookieHeader) {
    try {
      const response = await fetch(`${getApiOrigin()}/api/auth/me`, {
        headers: {
          Accept: "application/json",
          Cookie: cookieHeader,
        },
        cache: "no-store",
      });

      if (response.ok) {
        const payload = (await response.json()) as {
          user?: { role?: unknown };
        };
        if (isUserRole(payload.user?.role)) {
          destination = dashboardPathForRole(payload.user.role);
        }
      }
    } catch {
      // Fall through to login when the session cannot be verified.
    }
  }

  redirect(destination);
}
