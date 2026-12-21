import { Router } from "express";

import * as googleOAuthController from "./google-oauth.controller.js";

export const googleOAuthRouter: Router = Router();

googleOAuthRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

googleOAuthRouter.get("/", googleOAuthController.start);
googleOAuthRouter.get("/callback", googleOAuthController.callback);
