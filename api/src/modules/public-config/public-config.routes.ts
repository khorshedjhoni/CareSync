import { Router } from "express";

import { getPublicConfig } from "./public-config.service.js";

export const publicConfigRouter: Router = Router();

publicConfigRouter.get("/", (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=300");
  res.status(200).json({ config: getPublicConfig() });
});
