import { createHmac } from "node:crypto";

import { AppError } from "../../lib/http-error.js";
import { getSessionConfig } from "../../lib/security-config.js";
import { incrementRateLimitBucket } from "./rate-limit.repository.js";

const BUCKET_TTL_GRACE_MS = 60_000;

export type RateLimitRule = {
  action: string;
  scope: string;
  identity: string;
  limit: number;
  windowMs: number;
};

function buildBucketId(
  secret: string,
  rule: RateLimitRule,
  windowStartMs: number,
): string {
  return createHmac("sha256", secret)
    .update(
      `${rule.action}\u0000${rule.scope}\u0000${rule.identity}\u0000${windowStartMs}\u0000${rule.windowMs}`,
      "utf8",
    )
    .digest("hex");
}

async function enforceRule(rule: RateLimitRule): Promise<void> {
  const { secret } = getSessionConfig();
  const now = Date.now();
  const windowStartMs = Math.floor(now / rule.windowMs) * rule.windowMs;
  const windowEndMs = windowStartMs + rule.windowMs;
  const bucketId = buildBucketId(secret, rule, windowStartMs);

  const count = await incrementRateLimitBucket({
    id: bucketId,
    action: rule.action,
    scope: rule.scope,
    windowStart: new Date(windowStartMs),
    expiresAt: new Date(windowEndMs + BUCKET_TTL_GRACE_MS),
  });

  if (count > rule.limit) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((windowEndMs - now) / 1_000),
    );

    throw new AppError(
      429,
      "RATE_LIMITED",
      "Too many attempts. Please wait a moment and try again.",
      { retryAfterSeconds },
      { "Retry-After": String(retryAfterSeconds) },
    );
  }
}

export async function enforceRateLimits(
  rules: readonly RateLimitRule[],
): Promise<void> {
  for (const rule of rules) {
    try {
      await enforceRule(rule);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      console.error(
        "Rate limiter unavailable:",
        error instanceof Error ? error.message : "Unknown error",
      );

      throw new AppError(
        503,
        "RATE_LIMIT_UNAVAILABLE",
        "We could not process this request right now. Please try again shortly.",
      );
    }
  }
}
