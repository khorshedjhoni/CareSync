"use client";

import { Toaster } from "sonner";

import { useTheme } from "@/lib/use-theme";

export function ThemeToaster() {
  const { theme, mounted } = useTheme();

  return (
    <Toaster
      position="top-right"
      richColors
      closeButton
      duration={4000}
      theme={mounted ? theme : "system"}
    />
  );
}
