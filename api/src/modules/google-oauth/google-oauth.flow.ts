import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import type { Response } from "express";

import { isProduction } from "../../config/env.js";
import { getSessionConfig } from "../../lib/security-config.js";

export const GOOGLE_OAUTH_FLOW_COOKIE = "caresync_oauth_flow";
export const GOOGLE_OAUTH_FLOW_TTL_MS = 10 * 60 * 1_000;
export const GOOGLE_OAUTH_FLOW_COOKIE_PATH = "/api/auth/google";

const SIGNATURE_CONTEXT = "caresync-google-oauth-flow-v1";
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43,128}$/;
const MAX_RETURN_TO_LENGTH = 512;

export type GoogleOAuthFlow = {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
  issuedAt: number;
  expiresAt: number;
};

export type PkcePair = {
  codeVerifier: string;
  codeChallenge: string;
};

function hasControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function timingSafeStringEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left, "utf8");
  const rightBuffer = Buffer.from(right, "utf8");

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function createRandomToken(byteLength = 32): string {
  return randomBytes(byteLength).toString("base64url");
}

export function createPkcePair(): PkcePair {
  const codeVerifier = createRandomToken(64);
  const codeChallenge = createHash("sha256")
    .update(codeVerifier, "ascii")
    .digest("base64url");

  return { codeVerifier, codeChallenge };
}

export function sanitizeReturnTo(value: unknown): string {
  if (typeof value !== "string") {
    return "/";
  }

  const candidate = value.trim();
  if (
    candidate.length === 0 ||
    candidate.length > MAX_RETURN_TO_LENGTH ||
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    hasControlCharacters(candidate)
  ) {
    return "/";
  }

  try {
    const base = "https://caresync.invalid";
    const url = new URL(candidate, base);

    if (url.origin !== base) {
      return "/";
    }

    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      return "/";
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

function signPayload(payloadPart: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`${SIGNATURE_CONTEXT}\u0000${payloadPart}`, "utf8")
    .digest("base64url");
}

export function issueFlowCookieValue(flow: GoogleOAuthFlow): string {
  const { secret } = getSessionConfig();
  const payloadPart = Buffer.from(JSON.stringify(flow), "utf8").toString(
    "base64url",
  );
  const signature = signPayload(payloadPart, secret);

  return `${payloadPart}.${signature}`;
}

function isFlowPayload(value: unknown): value is GoogleOAuthFlow {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const candidate = value as Record<string, unknown>;
  const keys = Object.keys(candidate);

  if (keys.length !== 6) {
    return false;
  }

  if (
    typeof candidate.state !== "string" ||
    !TOKEN_PATTERN.test(candidate.state) ||
    typeof candidate.nonce !== "string" ||
    !TOKEN_PATTERN.test(candidate.nonce) ||
    typeof candidate.codeVerifier !== "string" ||
    !TOKEN_PATTERN.test(candidate.codeVerifier) ||
    typeof candidate.returnTo !== "string" ||
    typeof candidate.issuedAt !== "number" ||
    typeof candidate.expiresAt !== "number"
  ) {
    return false;
  }

  return (
    Number.isSafeInteger(candidate.issuedAt) &&
    Number.isSafeInteger(candidate.expiresAt)
  );
}

export function readFlowCookieValue(
  value: string | undefined,
  nowMs = Date.now(),
): GoogleOAuthFlow | null {
  if (!value) {
    return null;
  }

  const separator = value.indexOf(".");
  if (separator <= 0 || separator !== value.lastIndexOf(".")) {
    return null;
  }

  const payloadPart = value.slice(0, separator);
  const signature = value.slice(separator + 1);

  if (
    !payloadPart ||
    !signature ||
    !/^[A-Za-z0-9_-]+$/.test(payloadPart) ||
    !/^[A-Za-z0-9_-]+$/.test(signature)
  ) {
    return null;
  }

  let expectedSignature: string;
  try {
    const { secret } = getSessionConfig();
    expectedSignature = signPayload(payloadPart, secret);
  } catch {
    return null;
  }

  if (!timingSafeStringEqual(signature, expectedSignature)) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (!isFlowPayload(parsed)) {
    return null;
  }

  const lifetime = parsed.expiresAt - parsed.issuedAt;
  if (
    lifetime <= 0 ||
    lifetime > GOOGLE_OAUTH_FLOW_TTL_MS ||
    parsed.issuedAt > nowMs + 60_000 ||
    parsed.expiresAt <= nowMs
  ) {
    return null;
  }

  if (parsed.returnTo !== sanitizeReturnTo(parsed.returnTo)) {
    return null;
  }

  return parsed;
}

export function setFlowCookie(res: Response, value: string): void {
  res.cookie(GOOGLE_OAUTH_FLOW_COOKIE, value, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: GOOGLE_OAUTH_FLOW_COOKIE_PATH,
    maxAge: GOOGLE_OAUTH_FLOW_TTL_MS,
    expires: new Date(Date.now() + GOOGLE_OAUTH_FLOW_TTL_MS),
  });
}

export function clearFlowCookie(res: Response): void {
  res.clearCookie(GOOGLE_OAUTH_FLOW_COOKIE, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: GOOGLE_OAUTH_FLOW_COOKIE_PATH,
  });
}
