import type { RequestHandler } from "express";

import { getClientIp } from "../../lib/request.js";
import { enforceRateLimits } from "../rate-limit/rate-limit.service.js";
import type { ContactInput } from "./contact.validation.js";

const HOUR_MS = 60 * 60 * 1_000;

export const limitContact: RequestHandler = async (req, res, next) => {
  try {
    const input = res.locals.validatedBody as ContactInput;
    await enforceRateLimits([
      {
        action: "contact",
        scope: "ip",
        identity: getClientIp(req),
        limit: 10,
        windowMs: HOUR_MS,
      },
      {
        action: "contact",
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
