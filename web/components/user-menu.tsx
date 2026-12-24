"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  ChevronDown,
  LayoutDashboard,
  Loader2,
  LogOut,
  ReceiptText,
  UserRound,
  Wallet,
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
import {
  getDashboardNavItems,
  isDashboardNavItemActive,
  type DashboardNavKey,
} from "@/lib/dashboard-nav";
import {
  notifyDashboardHashChangeSoon,
  useDashboardHash,
} from "@/lib/use-dashboard-hash";

type UserMenuProps = {
  user: AuthUser;
  loggingOut: boolean;
  onLogout: () => void;
};

const navIcons = {
  dashboard: LayoutDashboard,
  appointments: CalendarClock,
  transactions: ReceiptText,
  queue: CalendarClock,
  earnings: Wallet,
} satisfies Record<DashboardNavKey, typeof LayoutDashboard>;

export function UserMenu({ user, loggingOut, onLogout }: UserMenuProps) {
  const pathname = usePathname();
  const hash = useDashboardHash();
  const navItems = getDashboardNavItems(user.role);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Account menu for ${user.name}`}
          className="group inline-flex items-center gap-2.5 rounded-full border border-border bg-background/75 py-1.5 pr-3 pl-1.5 text-left shadow-sm shadow-black/[0.04] dark:shadow-black/40 transition-colors hover:border-primary/30 hover:bg-accent/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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
        {navItems.map((item) => {
          const Icon = navIcons[item.key];
          const active = isDashboardNavItemActive(item, pathname, hash);
          return (
            <DropdownMenuItem key={item.key} asChild>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={notifyDashboardHashChangeSoon}
                className={
                  active
                    ? "bg-accent/70 font-semibold text-primary focus:bg-accent/70"
                    : undefined
                }
              >
                <Icon aria-hidden="true" />
                {item.label}
              </Link>
            </DropdownMenuItem>
          );
        })}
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
