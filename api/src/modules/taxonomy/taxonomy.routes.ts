import { Router } from "express";

import * as taxonomyController from "./taxonomy.controller.js";

export const taxonomyRouter: Router = Router();

taxonomyRouter.get("/departments", taxonomyController.listDepartments);
taxonomyRouter.get("/conditions", taxonomyController.listConditions);
