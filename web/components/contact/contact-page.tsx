"use client";

import { useEffect, useState } from "react";

import { apiRequest } from "@/lib/api";
import type { PublicConfig } from "@/lib/api-types";
import { DemoMap } from "@/components/demo-map";
import { ContactChannels } from "./contact-channels";
import { ContactForm } from "./contact-form";

export function ContactPage() {
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [configError, setConfigError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    apiRequest<{ config: PublicConfig }>("/api/public/config")
      .then((data) => {
        if (!cancelled) {
          setConfig(data.config);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConfigError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
      <ContactForm />
      <div className="space-y-6">
        <ContactChannels config={config} configError={configError} />
        <DemoMap />
      </div>
    </div>
  );
}
