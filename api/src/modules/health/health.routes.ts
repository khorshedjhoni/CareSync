import { Router } from "express";
import { checkDatabase } from "../../db/mongo.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  try {
    await checkDatabase();
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      status: "ok",
      services: {
        database: "up",
      },
    });
  } catch {
    res.setHeader("Cache-Control", "no-store");
    res.status(503).json({
      status: "unavailable",
      services: {
        database: "unavailable",
      },
    });
  }
});
