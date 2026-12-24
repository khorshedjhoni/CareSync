"use client";

import { useEffect } from "react";

import { DASHBOARD_HASH_EVENT } from "@/lib/use-dashboard-hash";

function scrollToHashTarget(): boolean {
  if (typeof window === "undefined") return true;
  const raw = window.location.hash.slice(1);
  if (!raw) return true;

  let id = raw;
  try {
    id = decodeURIComponent(raw);
  } catch {
    id = raw;
  }

  if (!id) return true;
  const target = document.getElementById(id);
  if (!target) return false;

  target.scrollIntoView({ block: "start", behavior: "auto" });
  return true;
}

/**
 * Scrolls to the section referenced by the current URL hash, including after
 * client-side navigation, reloads, and async dashboard panels that render
 * after loading finishes. Instant scrolling avoids motion preferences issues.
 */
export function DashboardHashScroll() {
  useEffect(() => {
    let observer: MutationObserver | null = null;
    let frame = 0;

    const stopObserving = () => {
      observer?.disconnect();
      observer = null;
    };

    const attempt = () => {
      if (scrollToHashTarget()) {
        stopObserving();
        return true;
      }
      return false;
    };

    const schedule = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        if (attempt()) return;
        if (!observer) {
          observer = new MutationObserver(() => {
            attempt();
          });
          observer.observe(document.body, { childList: true, subtree: true });
        }
      });
    };

    schedule();
    window.addEventListener("hashchange", schedule);
    window.addEventListener("popstate", schedule);
    window.addEventListener(DASHBOARD_HASH_EVENT, schedule);

    return () => {
      window.cancelAnimationFrame(frame);
      stopObserving();
      window.removeEventListener("hashchange", schedule);
      window.removeEventListener("popstate", schedule);
      window.removeEventListener(DASHBOARD_HASH_EVENT, schedule);
    };
  }, []);

  return null;
}
