"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

import { BrandLogo } from "@/components/brand-logo";
import { apiRequest } from "@/lib/api";
import type { PublicConfig } from "@/lib/api-types";

const quickLinks = [
  { label: "Home", href: "/" },
  { label: "How It Works", href: "/#how-it-works" },
  { label: "Our Approach", href: "/#our-approach" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

const DEFAULT_SOCIAL = {
  xUrl: "https://x.com",
  facebookUrl: "https://facebook.com",
  whatsappUrl: "https://wa.me",
};

function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M22 12.06C22 6.504 17.523 2 12 2S2 6.504 2 12.06c0 5.022 3.657 9.184 8.438 9.94v-7.03H7.898v-2.91h2.54V9.845c0-2.522 1.492-3.916 3.777-3.916 1.094 0 2.238.197 2.238.197v2.476h-1.26c-1.243 0-1.63.776-1.63 1.572v1.886h2.773l-.443 2.91h-2.33V22c4.78-.756 8.437-4.918 8.437-9.94Z" />
    </svg>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.52 3.48A11.94 11.94 0 0 0 12.02 0C5.4 0 .02 5.37 0 11.98c0 2.11.55 4.17 1.6 5.99L-.08 24l6.17-1.62a11.95 11.95 0 0 0 5.73 1.46h.01c6.61 0 11.99-5.38 12.01-11.99 0-3.2-1.24-6.21-3.32-8.37ZM12.01 22h-.01a9.94 9.94 0 0 1-5.07-1.39l-.36-.22-3.66.96.98-3.57-.24-.37a9.92 9.92 0 0 1-1.52-5.28C2.13 6.53 6.57 2.1 12.02 2.1c2.64 0 5.12 1.03 6.98 2.9a9.82 9.82 0 0 1 2.9 6.99c-.02 5.45-4.46 10.01-9.89 10.01Zm5.42-7.43c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.95 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.49 0 1.47 1.07 2.89 1.22 3.09.15.2 2.1 3.2 5.08 4.49.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();
  const [social, setSocial] = useState(DEFAULT_SOCIAL);

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ config: PublicConfig }>("/api/public/config")
      .then((data) => {
        if (!cancelled) {
          setSocial({
            xUrl: data.config.social?.xUrl || DEFAULT_SOCIAL.xUrl,
            facebookUrl: data.config.social?.facebookUrl || DEFAULT_SOCIAL.facebookUrl,
            whatsappUrl: data.config.social?.whatsappUrl || DEFAULT_SOCIAL.whatsappUrl,
          });
        }
      })
      .catch(() => {
        // Keep generic platform defaults so icons are never dead.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const socialLinks = [
    { label: "CareSync on X", href: social.xUrl, Icon: XIcon },
    { label: "CareSync on Facebook", href: social.facebookUrl, Icon: FacebookIcon },
    { label: "CareSync on WhatsApp", href: social.whatsappUrl, Icon: WhatsAppIcon },
  ];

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
            <div className="mt-6 flex items-center gap-3">
              {socialLinks.map(({ label, href, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="inline-flex size-10 items-center justify-center rounded-full border border-border bg-background/80 text-muted-foreground transition-colors hover:border-primary/30 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                >
                  <Icon className="size-4" />
                </a>
              ))}
            </div>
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
