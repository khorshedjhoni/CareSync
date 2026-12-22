"use client";

import Link from "next/link";
import {
  CalendarClock,
  ChevronDown,
  LayoutDashboard,
  Loader2,
  LogOut,
  UserRound,
} from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { UserAvatar } from "@/components/ui/user-avatar";
import { ROLE_LABELS, type AuthUser } from "@/lib/auth-types";

type UserMenuProps = {
  user: AuthUser;
  loggingOut: boolean;
  onLogout: () => void;
};

export function UserMenu({ user, loggingOut, onLogout }: UserMenuProps) {
  const dashboard =
    user.role === "ADMIN"
      ? { href: "/dashboard/admin", label: "Dashboard" }
      : user.role === "DOCTOR"
        ? { href: "/dashboard/operator", label: "Dashboard" }
        : { href: "/dashboard/patient", label: "Dashboard" };

  const secondary =
    user.role === "DOCTOR"
      ? { href: "/dashboard/operator", label: "Queue" }
      : user.role === "PATIENT"
        ? { href: "/dashboard/patient", label: "Appointments" }
        : null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Account menu for ${user.name}`}
          className="group inline-flex items-center gap-2.5 rounded-full border border-border bg-background/75 py-1.5 pr-3 pl-1.5 text-left shadow-sm shadow-foreground/[0.03] transition-colors hover:border-primary/30 hover:bg-accent/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <UserAvatar user={user} className="size-8" />
          <span className="flex min-w-0 flex-col">
            <span className="max-w-[9rem] truncate text-sm leading-tight font-semibold text-foreground">
              {user.name}
            </span>
            <span className="text-[0.65rem] leading-tight font-semibold tracking-[0.12em] text-primary uppercase">
              {ROLE_LABELS[user.role]}
            </span>
          </span>
          <ChevronDown
            className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
            aria-hidden="true"
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="font-normal">
          <div className="flex items-center gap-3">
            <UserAvatar user={user} className="size-10" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {user.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
              <p className="mt-1 text-[0.65rem] font-semibold tracking-[0.12em] text-primary uppercase">
                {ROLE_LABELS[user.role]}
              </p>
            </div>
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={dashboard.href}>
            <LayoutDashboard aria-hidden="true" />
            {dashboard.label}
          </Link>
        </DropdownMenuItem>
        {secondary && (
          <DropdownMenuItem asChild>
            <Link href={secondary.href}>
              <CalendarClock aria-hidden="true" />
              {secondary.label}
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/profile">
            <UserRound aria-hidden="true" />
            Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={loggingOut}
          onSelect={(event) => {
            event.preventDefault();
            onLogout();
          }}
          className="text-destructive focus:bg-destructive/10 focus:text-destructive"
        >
          {loggingOut ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <LogOut aria-hidden="true" />
          )}
          {loggingOut ? "Logging out..." : "Logout"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
