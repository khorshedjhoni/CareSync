import { Router } from "express";

import { getTopRatedDoctors, searchDoctors } from "./doctor-discovery.service.js";

export const doctorDiscoveryRouter: Router = Router();

doctorDiscoveryRouter.get("/", async (req, res) => {
  const result = await searchDoctors(req.query as Record<string, unknown>);
  res.status(200).json(result);
});

doctorDiscoveryRouter.get("/top-rated", async (req, res) => {
  const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : undefined;
  const result = await getTopRatedDoctors(Number.isFinite(limit) ? limit : 6);
  res.status(200).json(result);
});
