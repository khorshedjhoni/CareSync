import express, { Router } from "express";

import { requireAuth } from "../../middleware/auth.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as profileController from "./profile.controller.js";
import {
  validateAvatarUploadInput,
  validateProfileUpdateInput,
} from "./profile.validation.js";

export const profileRouter: Router = Router();

profileRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

profileRouter.get("/", requireAuth, profileController.getProfile);

profileRouter.patch(
  "/",
  requireTrustedOrigin,
  requireAuth,
  validateProfileUpdateInput,
  profileController.updateProfile,
);

profileRouter.post(
  "/avatar",
  requireTrustedOrigin,
  requireAuth,
  express.json({ limit: "3mb" }),
  validateAvatarUploadInput,
  profileController.uploadAvatar,
);
