"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  CalendarClock,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  ReceiptText,
  UserRound,
  Wallet,
} from "lucide-react";
import { toast } from "@/lib/toast";

import { useAuth } from "@/components/auth/auth-provider";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { UserAvatar } from "@/components/ui/user-avatar";
import { UserMenu } from "@/components/user-menu";
import { getApiErrorMessage } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/auth-types";
import {
  getDashboardNavItems,
  isDashboardNavItemActive,
  type DashboardNavKey,
} from "@/lib/dashboard-nav";
import {
  notifyDashboardHashChangeSoon,
  useDashboardHash,
} from "@/lib/use-dashboard-hash";

const dashboardNavIcons = {
  dashboard: LayoutDashboard,
  appointments: CalendarClock,
  transactions: ReceiptText,
  queue: CalendarClock,
  earnings: Wallet,
} satisfies Record<DashboardNavKey, typeof LayoutDashboard>;

const navigation = [
  { label: "Home", href: "/" },
  { label: "Find Specialists", href: "/find-specialists" },
  { label: "Clinics & Departments", href: "/clinics" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "AI Health Assistant", href: "/ai-assistant" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { user, status, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const hash = useDashboardHash();

  async function handleLogout() {
    if (loggingOut) {
      return;
    }

    setLoggingOut(true);
    try {
      await logout();
      toast.success("You have been logged out.");
      setOpen(false);
      if (pathname !== "/") {
        router.replace("/");
      }
    } catch (error) {
      toast.error(
        getApiErrorMessage(
          error,
          "We couldn't log you out. Please try again.",
        ),
      );
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/75 bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex h-[4.5rem] w-full max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          href="/"
          className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          aria-label="CareSync home"
        >
          <BrandLogo />
        </Link>

        <nav aria-label="Primary" className="hidden xl:block">
          <ul className="flex items-center gap-1">
            {navigation.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex h-10 items-center rounded-full px-4 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center justify-end gap-2 xl:flex">
          <ThemeToggle />
          {status === "loading" ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-full border border-border/70 bg-background/60 p-1.5 pr-3"
            >
              <span
                className="size-8 animate-pulse rounded-full bg-muted"
                aria-hidden="true"
              />
              <span
                className="h-3.5 w-20 animate-pulse rounded-full bg-muted"
                aria-hidden="true"
              />
              <span className="sr-only">Checking sign-in status</span>
            </div>
          ) : user ? (
            <UserMenu
              user={user}
              loggingOut={loggingOut}
              onLogout={() => {
                void handleLogout();
              }}
            />
          ) : (
            <div className="flex items-center gap-2">
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/register">Register</Link>
              </Button>
            </div>
          )}
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="rounded-full xl:hidden"
              aria-label="Open menu"
            >
              <Menu aria-hidden="true" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right">
            <SheetHeader>
              <SheetTitle>Explore CareSync</SheetTitle>
              <SheetDescription>
                A clearer path to specialist appointments and follow-up care.
              </SheetDescription>
            </SheetHeader>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background/70 py-1 pr-1 pl-4">
              <span className="text-sm font-medium text-foreground">Theme</span>
              <ThemeToggle />
            </div>

            <nav aria-label="Mobile" className="mt-4">
              <ul className="flex flex-col gap-1.5">
                {navigation.map((item) => (
                  <li key={item.href}>
                    <SheetClose asChild>
                      <Link
                        href={item.href}
                        className="flex items-center justify-between rounded-2xl px-4 py-3.5 text-base font-medium text-foreground transition-colors hover:bg-accent/70"
                      >
                        {item.label}
                        <ArrowUpRight
                          className="size-4 text-muted-foreground"
                          aria-hidden="true"
                        />
                      </Link>
                    </SheetClose>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="mt-auto rounded-2xl bg-accent/55 p-5">
              {status === "loading" ? (
                <div
                  role="status"
                  className="flex items-center gap-2.5 text-sm text-muted-foreground"
                >
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Checking sign-in status…
                </div>
              ) : user ? (
                <>
                  <div className="flex items-center gap-3">
                    <UserAvatar user={user} className="size-11 text-sm" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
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
                  {getDashboardNavItems(user.role).map((item, index) => {
                    const Icon = dashboardNavIcons[item.key];
                    const active = isDashboardNavItemActive(
                      item,
                      pathname,
                      hash,
                    );
                    return (
                      <SheetClose key={item.key} asChild>
                        <Button
                          asChild
                          variant="outline"
                          className={`${index === 0 ? "mt-4" : "mt-2"} w-full ${
                            active
                              ? "border-primary/50 bg-accent font-semibold text-primary"
                              : "bg-background/70"
                          }`}
                        >
                          <Link
                            href={item.href}
                            aria-current={active ? "page" : undefined}
                            onClick={notifyDashboardHashChangeSoon}
                          >
                            <Icon aria-hidden="true" />
                            {item.label}
                          </Link>
                        </Button>
                      </SheetClose>
                    );
                  })}
                  <SheetClose asChild>
                    <Button
                      asChild
                      variant="outline"
                      className="mt-2 w-full bg-background/70"
                    >
                      <Link href="/profile">
                        <UserRound aria-hidden="true" />
                        Profile
                      </Link>
                    </Button>
                  </SheetClose>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-2 w-full bg-background/70"
                    onClick={() => {
                      void handleLogout();
                    }}
                    disabled={loggingOut}
                  >
                    {loggingOut ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <LogOut aria-hidden="true" />
                    )}
                    {loggingOut ? "Logging out…" : "Logout"}
                  </Button>
                </>
              ) : (
                <>
                  <p className="font-heading text-xl leading-snug text-foreground">
                    Sign in or create an account to continue with CareSync.
                  </p>
                  <div className="mt-4 grid gap-2">
                    <SheetClose asChild>
                      <Button asChild className="w-full">
                        <Link href="/register">Register</Link>
                      </Button>
                    </SheetClose>
                    <SheetClose asChild>
                      <Button
                        asChild
                        variant="outline"
                        className="w-full bg-background/70"
                      >
                        <Link href="/login">Sign in</Link>
                      </Button>
                    </SheetClose>
                  </div>
                </>
              )}
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
