import { Router } from "express";

import { requireAuth } from "../../middleware/auth.js";
import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as authController from "./auth.controller.js";
import { limitLogin, limitRegistration } from "./auth.rate-limit.js";
import {
  validateLoginInput,
  validateRegisterInput,
} from "./auth.validation.js";

export const authRouter: Router = Router();

authRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

authRouter.post(
  "/register",
  requireTrustedOrigin,
  validateRegisterInput,
  limitRegistration,
  authController.register,
);

authRouter.post(
  "/login",
  requireTrustedOrigin,
  validateLoginInput,
  limitLogin,
  authController.login,
);

authRouter.post("/logout", requireTrustedOrigin, authController.logout);

authRouter.get("/me", requireAuth, authController.me);
