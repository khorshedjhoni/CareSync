import { HeartPulse } from "lucide-react";

import { cn } from "@/lib/utils";

export function BrandLogo({
  className,
  iconOnly = false,
}: {
  className?: string;
  iconOnly?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className="grid size-9 place-items-center rounded-[0.85rem] bg-primary text-primary-foreground shadow-sm shadow-primary/20">
        <HeartPulse className="size-[1.15rem]" aria-hidden="true" />
      </span>
      {!iconOnly && (
        <span className="text-[1.15rem] font-semibold tracking-[-0.03em] text-foreground">
          CareSync
        </span>
      )}
    </span>
  );
}
