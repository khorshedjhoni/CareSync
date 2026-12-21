import type { RequestHandler } from "express";

import { getClientIp } from "../../lib/request.js";
import { enforceRateLimits } from "../rate-limit/rate-limit.service.js";
import type { LoginInput, RegisterInput } from "./auth.validation.js";

const HOUR_MS = 60 * 60 * 1_000;
const TEN_MINUTES_MS = 10 * 60 * 1_000;

export const limitRegistration: RequestHandler = async (req, res, next) => {
  try {
    const input = res.locals.validatedBody as RegisterInput;
    await enforceRateLimits([
      {
        action: "auth:register",
        scope: "ip",
        identity: getClientIp(req),
        limit: 10,
        windowMs: HOUR_MS,
      },
      {
        action: "auth:register",
        scope: "email",
        identity: input.email,
        limit: 5,
        windowMs: HOUR_MS,
      },
    ]);
    next();
  } catch (error) {
    next(error);
  }
};

export const limitLogin: RequestHandler = async (req, res, next) => {
  try {
    const input = res.locals.validatedBody as LoginInput;
    await enforceRateLimits([
      {
        action: "auth:login",
        scope: "ip",
        identity: getClientIp(req),
        limit: 30,
        windowMs: TEN_MINUTES_MS,
      },
      {
        action: "auth:login",
        scope: "email",
        identity: input.email,
        limit: 10,
        windowMs: TEN_MINUTES_MS,
      },
    ]);
    next();
  } catch (error) {
    next(error);
  }
};
