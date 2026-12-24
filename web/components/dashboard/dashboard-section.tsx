import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type DashboardSectionTone = "a" | "b";

export function dashboardTone(index: number): DashboardSectionTone {
  return index % 2 === 0 ? "a" : "b";
}

type DashboardSectionProps = {
  tone: DashboardSectionTone;
  title: string;
  description?: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  actions?: ReactNode;
  id?: string;
};

export function DashboardSection({
  tone,
  title,
  description,
  icon: Icon,
  children,
  className,
  contentClassName,
  actions,
  id,
}: DashboardSectionProps) {
  return (
    <section
      id={id}
      className={cn(
        "rounded-[2rem] scroll-mt-24 border p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8",
        tone === "a"
          ? "border-primary/15 bg-(--section-a)"
          : "border-border bg-(--section-b)",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 h-10 w-1 shrink-0 rounded-full bg-primary"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <h2 className="font-heading text-2xl tracking-[-0.02em] text-foreground">
                  {title}
                </h2>
              </div>
              {description ? (
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {description}
                </p>
              ) : null}
            </div>
          </div>
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </div>

      <div className={cn("mt-6", contentClassName)}>{children}</div>
    </section>
  );
}
