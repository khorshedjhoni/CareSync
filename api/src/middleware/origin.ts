import type { RequestHandler } from "express";

import { env } from "../config/env.js";
import {
  parseCookieHeader,
  SESSION_COOKIE_NAME,
} from "../lib/cookies.js";
import { AppError } from "../lib/http-error.js";

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export const requireTrustedOrigin: RequestHandler = (req, res, next) => {
  if (!UNSAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  res.vary("Origin");

  const origin = req.headers.origin;
  if (typeof origin !== "string" || origin !== env.appOrigin) {
    next(
      new AppError(
        403,
        "UNTRUSTED_ORIGIN",
        "This request origin is not allowed.",
      ),
    );
    return;
  }

  next();
};

// Applies to every unsafe request that carries a CareSync session cookie.
export const protectCookieMutations: RequestHandler = (req, res, next) => {
  if (!UNSAFE_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const cookies = parseCookieHeader(req.headers.cookie);
  if (!Object.hasOwn(cookies, SESSION_COOKIE_NAME)) {
    next();
    return;
  }

  requireTrustedOrigin(req, res, next);
};
