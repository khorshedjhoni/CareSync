import type { RequestHandler } from "express";

import { clearSessionCookie, setSessionCookie } from "../../lib/cookies.js";
import { AppError } from "../../lib/http-error.js";
import {
  getCurrentUser,
  loginUser,
  registerUser,
} from "./auth.service.js";
import type { LoginInput, RegisterInput } from "./auth.validation.js";

export const register: RequestHandler = async (_req, res) => {
  const input = res.locals.validatedBody as RegisterInput;
  const session = await registerUser(input);

  setSessionCookie(res, session.token, session.expiresInSeconds);
  res.status(201).json({ user: session.user });
};

export const login: RequestHandler = async (_req, res) => {
  const input = res.locals.validatedBody as LoginInput;
  const session = await loginUser(input);

  setSessionCookie(res, session.token, session.expiresInSeconds);
  res.status(200).json({ user: session.user });
};

export const logout: RequestHandler = (_req, res) => {
  clearSessionCookie(res);
  res.status(200).json({ success: true });
};

export const me: RequestHandler = (req, res) => {
  if (!req.authUser) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }

  res.status(200).json({ user: getCurrentUser(req.authUser) });
};
