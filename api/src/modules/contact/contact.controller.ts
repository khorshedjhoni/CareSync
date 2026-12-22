import type { RequestHandler } from "express";

import { createSupportTicket } from "./contact.service.js";
import type { ContactInput } from "./contact.validation.js";

export const createContact: RequestHandler = async (req, res) => {
  const input = res.locals.validatedBody as ContactInput;
  const ticket = await createSupportTicket(input);

  res.status(201).json({ ticket });
};
