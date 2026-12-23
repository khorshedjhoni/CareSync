import type { UserRole } from "./auth-types";

export function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "ADMIN":
      return "/dashboard/admin";
    case "DOCTOR":
      return "/dashboard/operator";
    case "PATIENT":
    default:
      return "/dashboard/patient";
  }
}

function normalizePath(path: string): string {
  const withoutHash = path.split("#", 1)[0] ?? path;
  const pathname = withoutHash.split("?", 1)[0] ?? "/";
  return pathname || "/";
}

export function isDashboardPath(path: string): boolean {
  const pathname = normalizePath(path);
  return pathname === "/dashboard" || pathname.startsWith("/dashboard/");
}

export function dashboardRoleForPath(path: string): UserRole | null {
  const pathname = normalizePath(path);
  if (pathname === "/dashboard/admin" || pathname.startsWith("/dashboard/admin/")) {
    return "ADMIN";
  }
  if (pathname === "/dashboard/operator" || pathname.startsWith("/dashboard/operator/")) {
    return "DOCTOR";
  }
  if (pathname === "/dashboard/patient" || pathname.startsWith("/dashboard/patient/")) {
    return "PATIENT";
  }
  return null;
}

export function resolvePostAuthRedirect(role: UserRole, requested: string | null | undefined): string {
  const fallback = dashboardPathForRole(role);
  if (!requested) {
    return fallback;
  }

  const trimmed = requested.trim();
  if (!trimmed || trimmed === "/") {
    return fallback;
  }

  const dashboardRole = dashboardRoleForPath(trimmed);
  if (dashboardRole) {
    return dashboardRole === role ? trimmed : fallback;
  }

  // Non-dashboard paths (e.g. /profile, /doctors/...) are safe to keep.
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/login")) {
    return trimmed;
  }

  return fallback;
}
