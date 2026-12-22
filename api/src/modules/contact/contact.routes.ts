import { Router } from "express";

import { requireTrustedOrigin } from "../../middleware/origin.js";
import * as contactController from "./contact.controller.js";
import { limitContact } from "./contact.rate-limit.js";
import { validateContactInput } from "./contact.validation.js";

export const contactRouter: Router = Router();

contactRouter.post(
  "/contact",
  requireTrustedOrigin,
  validateContactInput,
  limitContact,
  contactController.createContact,
);
