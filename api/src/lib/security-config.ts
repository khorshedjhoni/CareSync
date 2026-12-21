import { env } from "../config/env.js";
import { AppError } from "./http-error.js";

const DURATION_UNITS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3_600,
  d: 86_400,
};

export type SessionConfig = {
  secret: string;
  expiresInSeconds: number;
};

function parseExpiresInSeconds(raw: string): number {
  const match = /^(\d+)([smhd])?$/.exec(raw);
  if (!match) {
    throw new AppError(
      503,
      "AUTH_NOT_CONFIGURED",
      "Authentication is not configured correctly.",
    );
  }

  const amount = Number(match[1]);
  const unit = match[2] ?? "s";
  const seconds = amount * (DURATION_UNITS[unit] ?? 0);

  if (!Number.isSafeInteger(seconds) || seconds < 300 || seconds > 2_592_000) {
    throw new AppError(
      503,
      "AUTH_NOT_CONFIGURED",
      "Authentication is not configured correctly.",
    );
  }

  return seconds;
}

export function getSessionConfig(): SessionConfig {
  const secret = env.jwtSecret;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new AppError(
      503,
      "AUTH_NOT_CONFIGURED",
      "Authentication is not configured correctly.",
    );
  }

  return {
    secret,
    expiresInSeconds: parseExpiresInSeconds(env.jwtExpiresIn),
  };
}
