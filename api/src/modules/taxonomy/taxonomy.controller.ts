import type { RequestHandler } from "express";

import {
  listConditions as listAllConditions,
  listDepartments as listAllDepartments,
} from "./taxonomy.service.js";

export const listDepartments: RequestHandler = async (_req, res) => {
  const departments = await listAllDepartments();
  res.status(200).json({ departments });
};

export const listConditions: RequestHandler = async (_req, res) => {
  const conditions = await listAllConditions();
  res.status(200).json({ conditions });
};
