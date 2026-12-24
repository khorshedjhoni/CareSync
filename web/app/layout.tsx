import type { Metadata, Viewport } from "next";

import { AuthProvider } from "@/components/auth/auth-provider";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeToaster } from "@/components/theme-toaster";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "CareSync — Specialist care, thoughtfully connected",
    template: "%s | CareSync",
  },
  description:
    "CareSync brings specialist discovery, appointment booking, secure payment, and follow-up records into one clear healthcare experience.",
  applicationName: "CareSync",
  icons: {
    icon: "/icon.svg",
  },
};

const themeInitScript = `(function(){var dark=false;try{var stored=localStorage.getItem("caresync-theme");if(stored==="dark"){dark=true;}else if(stored!=="light"){dark=window.matchMedia("(prefers-color-scheme: dark)").matches;}}catch(error){try{dark=window.matchMedia("(prefers-color-scheme: dark)").matches;}catch(error){}}var root=document.documentElement;root.classList.toggle("dark",dark);root.dataset.theme=dark?"dark":"light";root.style.colorScheme=dark?"dark":"light";})();`;

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground"
        >
          Skip to main content
        </a>
        <AuthProvider>
          <SiteHeader />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </AuthProvider>
        <ThemeToaster />
      </body>
    </html>
  );
}
