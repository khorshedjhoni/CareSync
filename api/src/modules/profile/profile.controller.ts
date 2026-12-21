import type { Request, RequestHandler } from "express";

import { AppError } from "../../lib/http-error.js";
import { getCurrentUser } from "../auth/auth.service.js";
import type { AuthenticatedUser } from "../users/user.types.js";
import {
  updateUserAvatar,
  updateUserProfile,
} from "./profile.service.js";
import type {
  ProfileUpdateInput,
  ValidatedAvatar,
} from "./profile.validation.js";

function requireAuthUser(req: Request): AuthenticatedUser {
  if (!req.authUser) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }

  return req.authUser;
}

export const getProfile: RequestHandler = (req, res) => {
  res.status(200).json({ user: getCurrentUser(requireAuthUser(req)) });
};

export const updateProfile: RequestHandler = async (req, res) => {
  const input = res.locals.validatedBody as ProfileUpdateInput;
  const user = await updateUserProfile(requireAuthUser(req), input);

  res.status(200).json({ user });
};

export const uploadAvatar: RequestHandler = async (req, res) => {
  const avatar = res.locals.validatedAvatar as ValidatedAvatar;
  const user = await updateUserAvatar(requireAuthUser(req), avatar);

  res.status(200).json({ user });
};
