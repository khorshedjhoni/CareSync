"use client";

import { Moon, Sun } from "lucide-react";

import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/use-theme";

type ThemeToggleProps = {
  size?: "default" | "large";
  className?: string;
};

export function ThemeToggle({
  size = "default",
  className,
}: ThemeToggleProps = {}) {
  const { theme, mounted, toggleTheme } = useTheme();

  if (!mounted) {
    return (
      <span
        aria-hidden="true"
        className={cn("theme-toggle-placeholder", className)}
        data-size={size}
      />
    );
  }

  const isDark = theme === "dark";

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      className={cn("theme-toggle", className)}
      data-state={theme}
      data-size={size}
      onClick={toggleTheme}
    >
      <span className="theme-toggle__track" aria-hidden="true">
        <span className="theme-toggle__base" />
        <span className="theme-toggle__face">
          <span className="theme-toggle__icon theme-toggle__icon--sun">
            <Sun strokeWidth={1.75} />
          </span>
          <span className="theme-toggle__icon theme-toggle__icon--moon">
            <Moon strokeWidth={1.75} />
          </span>
        </span>
        <span className="theme-toggle__thumb">
          <span className="theme-toggle__thumb-icon theme-toggle__thumb-icon--sun">
            <Sun strokeWidth={1.75} />
          </span>
          <span className="theme-toggle__thumb-icon theme-toggle__thumb-icon--moon">
            <Moon strokeWidth={1.75} />
          </span>
        </span>
      </span>
    </button>
  );
}
