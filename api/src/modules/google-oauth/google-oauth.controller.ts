import type { Request, RequestHandler, Response } from "express";

import {
  parseCookieHeader,
  setSessionCookie,
} from "../../lib/cookies.js";
import { AppError } from "../../lib/http-error.js";
import { getClientIp } from "../../lib/request.js";
import { enforceRateLimits } from "../rate-limit/rate-limit.service.js";
import {
  clearFlowCookie,
  GOOGLE_OAUTH_FLOW_COOKIE,
  readFlowCookieValue,
  setFlowCookie,
} from "./google-oauth.flow.js";
import {
  completeGoogleOAuth,
  startGoogleOAuth,
} from "./google-oauth.service.js";

const TEN_MINUTES_MS = 10 * 60 * 1_000;

function getQueryString(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    return null;
  }

  return trimmed;
}

function mapOAuthErrorCode(error: unknown): string {
  if (!(error instanceof AppError)) {
    return "oauth_failed";
  }

  switch (error.code) {
    case "OAUTH_NOT_CONFIGURED":
    case "AUTH_NOT_CONFIGURED":
      return "oauth_not_configured";
    case "RATE_LIMITED":
      return "rate_limited";
    case "OAUTH_FLOW_INVALID":
    case "OAUTH_STATE_MISMATCH":
      return "oauth_session_expired";
    case "OAUTH_ACCESS_DENIED":
      return "oauth_cancelled";
    case "OAUTH_EMAIL_CONFLICT":
      return "oauth_email_conflict";
    case "OAUTH_ACCOUNT_SUSPENDED":
      return "account_suspended";
    case "OAUTH_NOT_ALLOWED":
    case "OAUTH_EMAIL_UNVERIFIED":
      return "oauth_not_allowed";
    default:
      return "oauth_failed";
  }
}

function redirectWithOAuthError(
  req: Request,
  res: Response,
  error: unknown,
  stage: "start" | "callback",
): void {
  const code = mapOAuthErrorCode(error);

  if (error instanceof AppError) {
    if (error.headers) {
      for (const [name, value] of Object.entries(error.headers)) {
        res.setHeader(name, value);
      }
    }
  } else {
    console.error(
      `Google OAuth ${stage} failed:`,
      error instanceof Error ? error.message : "Unknown error",
    );
  }

  res.redirect(303, `/login?oauthError=${encodeURIComponent(code)}`);
}

export const start: RequestHandler = async (req, res) => {
  try {
    await enforceRateLimits([
      {
        action: "auth:google:start",
        scope: "ip",
        identity: getClientIp(req),
        limit: 20,
        windowMs: TEN_MINUTES_MS,
      },
    ]);

    const result = startGoogleOAuth(req.query.returnTo);
    setFlowCookie(res, result.flowCookieValue);
    res.redirect(302, result.authorizationUrl);
  } catch (error) {
    clearFlowCookie(res);
    redirectWithOAuthError(req, res, error, "start");
  }
};

export const callback: RequestHandler = async (req, res) => {
  try {
    const cookies = parseCookieHeader(req.headers.cookie);
    const flowCookieValue = cookies[GOOGLE_OAUTH_FLOW_COOKIE];
    clearFlowCookie(res);

    await enforceRateLimits([
      {
        action: "auth:google:callback",
        scope: "ip",
        identity: getClientIp(req),
        limit: 30,
        windowMs: TEN_MINUTES_MS,
      },
    ]);

    const providerError = getQueryString(req.query.error, 128);
    if (providerError) {
      if (providerError === "access_denied") {
        throw new AppError(
          400,
          "OAUTH_ACCESS_DENIED",
          "Google sign-in was cancelled.",
        );
      }

      throw new AppError(
        400,
        "OAUTH_EXCHANGE_FAILED",
        "Google sign-in could not be completed.",
      );
    }

    const flow = readFlowCookieValue(flowCookieValue);
    if (!flow) {
      throw new AppError(
        400,
        "OAUTH_FLOW_INVALID",
        "Your Google sign-in session is missing or has expired.",
      );
    }

    const state = getQueryString(req.query.state, 128);
    const code = getQueryString(req.query.code, 2_048);
    if (!state || !code) {
      throw new AppError(
        400,
        "OAUTH_STATE_MISMATCH",
        "We couldn't verify this Google sign-in response. Please try again.",
      );
    }

    const result = await completeGoogleOAuth({ code, state, flow });
    setSessionCookie(res, result.session.token, result.session.expiresInSeconds);
    res.redirect(303, result.returnTo);
  } catch (error) {
    clearFlowCookie(res);
    redirectWithOAuthError(req, res, error, "callback");
  }
};
