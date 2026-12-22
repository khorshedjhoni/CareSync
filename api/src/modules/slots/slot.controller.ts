import type { Request, RequestHandler } from "express";

import { AppError } from "../../lib/http-error.js";
import { parseObjectIdParam } from "../../lib/object-id.js";
import * as slotService from "./slot.service.js";
import type { SlotUpdateInput, SlotWriteInput } from "./slot.validation.js";

function requireDoctor(req: Request): NonNullable<Request["authUser"]> {
  if (!req.authUser) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  return req.authUser;
}

export const listMySlotsHandler: RequestHandler = async (req, res) => {
  const user = requireDoctor(req);
  const slots = await slotService.listMySlots(user.id);
  res.status(200).json({ slots });
};

export const createSlotHandler: RequestHandler = async (req, res) => {
  const user = requireDoctor(req);
  const input = res.locals.validatedBody as SlotWriteInput;
  const slot = await slotService.createSlot(user.id, input);
  res.status(201).json({ slot });
};

export const updateSlotHandler: RequestHandler = async (req, res) => {
  const user = requireDoctor(req);
  const slotId = parseObjectIdParam(req.params.id);
  const input = res.locals.validatedBody as SlotUpdateInput;
  const slot = await slotService.updateSlot(user.id, slotId, input);
  res.status(200).json({ slot });
};

export const deleteSlotHandler: RequestHandler = async (req, res) => {
  const user = requireDoctor(req);
  const slotId = parseObjectIdParam(req.params.id);
  const result = await slotService.deleteSlot(user.id, slotId);
  res.status(200).json(result);
};

export const getPublicDoctorSlotsHandler: RequestHandler = async (req, res) => {
  const doctorId = parseObjectIdParam(req.params.id);
  const availability =
    await slotService.getPublicDoctorAvailability(doctorId);
  res.status(200).json(availability);
};
