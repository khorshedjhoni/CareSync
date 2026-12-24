import type { UserRole } from "@/lib/auth-types";

export type DashboardNavKey =
  | "dashboard"
  | "appointments"
  | "transactions"
  | "queue"
  | "earnings";

export type DashboardNavItem = {
  key: DashboardNavKey;
  href: string;
  label: string;
  hash: string | null;
};

export const ADMIN_DASHBOARD_NAV: DashboardNavItem[] = [
  {
    key: "dashboard",
    href: "/dashboard/admin",
    label: "Dashboard",
    hash: null,
  },
];

export const PATIENT_DASHBOARD_NAV: DashboardNavItem[] = [
  {
    key: "dashboard",
    href: "/dashboard/patient",
    label: "Dashboard",
    hash: null,
  },
  {
    key: "appointments",
    href: "/dashboard/patient#appointments",
    label: "My Appointments",
    hash: "#appointments",
  },
  {
    key: "transactions",
    href: "/dashboard/patient#payments",
    label: "Transactions",
    hash: "#payments",
  },
];

export const DOCTOR_DASHBOARD_NAV: DashboardNavItem[] = [
  {
    key: "dashboard",
    href: "/dashboard/operator",
    label: "Dashboard",
    hash: null,
  },
  {
    key: "queue",
    href: "/dashboard/operator#queue",
    label: "Queue",
    hash: "#queue",
  },
  {
    key: "earnings",
    href: "/dashboard/operator#earnings",
    label: "Earnings",
    hash: "#earnings",
  },
];

export function getDashboardNavItems(role: UserRole): DashboardNavItem[] {
  if (role === "ADMIN") return ADMIN_DASHBOARD_NAV;
  if (role === "DOCTOR") return DOCTOR_DASHBOARD_NAV;
  return PATIENT_DASHBOARD_NAV;
}

export function isDashboardNavItemActive(
  item: DashboardNavItem,
  pathname: string,
  hash: string,
): boolean {
  const targetPath = item.href.split("#", 1)[0] ?? item.href;
  if (pathname !== targetPath) return false;
  if (item.hash) return hash === item.hash;
  return !hash || hash === "#";
}
