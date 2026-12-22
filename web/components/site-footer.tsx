import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Our Approach", href: "/#our-approach" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-secondary/45">
      <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="grid gap-10 md:grid-cols-[1.4fr_0.7fr_1fr]">
          <div>
            <Link
              href="/"
              className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              aria-label="CareSync home"
            >
              <BrandLogo />
            </Link>
            <p className="mt-5 max-w-sm text-sm leading-7 text-muted-foreground">
              CareSync is designed to make specialist care easier to navigate,
              with clear availability, secure payments, and organized follow-up.
            </p>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-foreground">Explore</h2>
            <ul className="mt-4 space-y-3">
              {quickLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-border bg-background/65 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              Healthcare disclaimer
            </div>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              CareSync supports appointment access and does not provide
              emergency care. For an emergency, contact your local emergency
              services or go to the nearest emergency department.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} CareSync. All rights reserved.</p>
          <p>Designed around clarity, privacy, and continuity of care.</p>
        </div>
      </div>
    </footer>
  );
}
