import { Router } from "express";

import { getPublicMetrics, getPublicTestimonials } from "../doctors/doctor-discovery.service.js";
import { getDatabase } from "../../db/mongo.js";

export const publicHomeRouter: Router = Router();

publicHomeRouter.get("/clinics", async (_req, res) => {
  const db = await getDatabase();
  const rows = await db.collection("users").aggregate([
    { $match: { role: "DOCTOR", accountStatus: "Active", "doctorApplication.status": "Approved", "doctorApplication.details.clinicAffiliation": { $type: "string", $nin: [null, ""] } } },
    { $group: { _id: "$doctorApplication.details.clinicAffiliation", city: { $first: "$doctorApplication.details.city" }, demo: { $max: { $cond: [{ $eq: ["$demo", true] }, true, false] } }, doctorCount: { $sum: 1 } } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, name: "$_id", city: 1, demo: 1, doctorCount: 1 } },
  ]).toArray();
  res.status(200).json({ clinics: rows });
});

publicHomeRouter.get("/metrics", async (_req, res) => {
  res.status(200).json({ metrics: await getPublicMetrics() });
});

publicHomeRouter.get("/testimonials", async (req, res) => {
  const limit = typeof req.query.limit === "string" ? Number(req.query.limit) : undefined;
  const result = await getPublicTestimonials(Number.isFinite(limit) ? limit : 10);
  res.status(200).json(result);
});
