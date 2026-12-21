import { env, isProduction } from "../config/env.js";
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

export type GoogleOAuthConfig = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

function oauthConfigurationError(): AppError {
  return new AppError(
    503,
    "OAUTH_NOT_CONFIGURED",
    "Google sign-in is not configured correctly.",
  );
}

export function getGoogleOAuthConfig(): GoogleOAuthConfig {
  const clientId = env.googleClientId;
  const clientSecret = env.googleClientSecret;
  const rawRedirectUri = env.googleOAuthRedirectUri;

  if (!clientId || !clientSecret || !rawRedirectUri) {
    throw oauthConfigurationError();
  }

  let redirectUrl: URL;
  try {
    redirectUrl = new URL(rawRedirectUri);
  } catch {
    throw oauthConfigurationError();
  }

  const allowedProtocol =
    redirectUrl.protocol === "https:" ||
    (redirectUrl.protocol === "http:" && !isProduction());

  if (
    !allowedProtocol ||
    redirectUrl.origin !== env.appOrigin ||
    redirectUrl.pathname !== "/api/auth/google/callback" ||
    redirectUrl.search ||
    redirectUrl.hash ||
    redirectUrl.username ||
    redirectUrl.password
  ) {
    throw oauthConfigurationError();
  }

  return {
    clientId,
    clientSecret,
    redirectUri: redirectUrl.href,
  };
}

export function getImgBbApiKey(): string {
  const apiKey = env.imgbbApiKey;

  if (!apiKey) {
    throw new AppError(
      503,
      "AVATAR_NOT_CONFIGURED",
      "Profile photo uploads are not configured.",
    );
  }

  return apiKey;
}
