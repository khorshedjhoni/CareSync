"use client";

import { useState } from "react";

import type { AuthUser } from "@/lib/auth-types";
import { getInitials } from "@/lib/auth-types";
import { cn } from "@/lib/utils";

type UserAvatarProps = {
  user: Pick<AuthUser, "name" | "profileImageUrl">;
  className?: string;
};

export function UserAvatar({ user, className }: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageUrl = user.profileImageUrl;
  const showImage = Boolean(imageUrl) && failedUrl !== imageUrl;

  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 text-xs font-semibold text-primary ring-1 ring-primary/10",
        className,
      )}
      aria-hidden="true"
    >
      {showImage && imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- User-supplied HTTPS avatars must load directly without server-side fetching or optimization.
        <img
          src={imageUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailedUrl(imageUrl)}
        />
      ) : (
        <span>{getInitials(user.name)}</span>
      )}
    </span>
  );
}
