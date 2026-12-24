"use client";

import { useEffect, useState } from "react";

export const DASHBOARD_HASH_EVENT = "caresync:dashboard-hash";

export function notifyDashboardHashChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(DASHBOARD_HASH_EVENT));
  }
}

export function useDashboardHash(): string {
  const [hash, setHash] = useState("");

  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    window.addEventListener(DASHBOARD_HASH_EVENT, sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
      window.removeEventListener(DASHBOARD_HASH_EVENT, sync);
    };
  }, []);

  return hash;
}

export function notifyDashboardHashChangeSoon() {
  if (typeof window !== "undefined") {
    const notify = () => notifyDashboardHashChange();
    window.setTimeout(notify, 0);
    window.requestAnimationFrame(notify);
  }
}
