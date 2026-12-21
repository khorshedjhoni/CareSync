import type { RequestHandler } from "express";

import { clearSessionCookie, parseCookieHeader, SESSION_COOKIE_NAME } from "../lib/cookies.js";
import { AppError } from "../lib/http-error.js";
import { verifySessionToken } from "../lib/jwt.js";
import {
  toAuthenticatedUser,
  type UserRole,
} from "../modules/users/user.types.js";
import { findUserById } from "../modules/users/users.repository.js";

const UNAUTHENTICATED_MESSAGE = "Authentication is required.";

export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const cookies = parseCookieHeader(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];

    if (!token) {
      throw new AppError(401, "UNAUTHENTICATED", UNAUTHENTICATED_MESSAGE);
    }

    const userId = verifySessionToken(token);
    if (!userId) {
      clearSessionCookie(res);
      throw new AppError(401, "UNAUTHENTICATED", UNAUTHENTICATED_MESSAGE);
    }

    const user = await findUserById(userId);
    if (!user) {
      clearSessionCookie(res);
      throw new AppError(401, "UNAUTHENTICATED", UNAUTHENTICATED_MESSAGE);
    }

    if (user.accountStatus !== "Active") {
      clearSessionCookie(res);
      throw new AppError(403, "ACCOUNT_SUSPENDED", "This account is not active.");
    }

    req.authUser = toAuthenticatedUser(user);
    next();
  } catch (error) {
    next(error);
  }
};

export function requireRole(...allowedRoles: readonly UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.authUser) {
      next(new AppError(401, "UNAUTHENTICATED", UNAUTHENTICATED_MESSAGE));
      return;
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to access this resource.",
        ),
      );
      return;
    }

    next();
  };
}
