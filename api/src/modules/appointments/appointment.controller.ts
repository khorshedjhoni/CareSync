import type { Request, RequestHandler } from "express";

import { AppError } from "../../lib/http-error.js";
import { parseObjectIdParam } from "../../lib/object-id.js";
import * as appointmentService from "./appointment.service.js";
import type { AppointmentAttendanceInput, AppointmentCreateInput } from "./appointment.validation.js";

function requireUser(req: Request): NonNullable<Request["authUser"]> {
  if (!req.authUser) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  return req.authUser;
}

export const createAppointmentHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const input = res.locals.validatedBody as AppointmentCreateInput;
  const appointment = await appointmentService.createAppointment(
    user.id,
    input,
  );
  res.status(201).json({ appointment });
};

export const getAppointmentHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const appointment = await appointmentService.getAppointmentForViewer(
    user,
    appointmentId,
  );
  res.status(200).json({ appointment });
};

export const listMyAppointmentsHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointments = await appointmentService.listMyAppointments(user);
  res.status(200).json({ appointments });
};

export const cancelAppointmentHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const appointment = await appointmentService.cancelMyPendingAppointment(
    user,
    appointmentId,
  );
  res.status(200).json({ appointment });
};

export const getDoctorQueueHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const queue = await appointmentService.getDoctorQueue(user);
  res.status(200).json(queue);
};

export const startAppointmentHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const appointment = await appointmentService.startMyAppointment(
    user,
    appointmentId,
  );
  res.status(200).json({ appointment });
};

export const completeAppointmentHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const appointment = await appointmentService.completeMyAppointment(
    user,
    appointmentId,
  );
  res.status(200).json({ appointment });
};

export const markAttendanceHandler: RequestHandler = async (req, res) => {
  const user = requireUser(req);
  const appointmentId = parseObjectIdParam(req.params.id);
  const input = res.locals.validatedBody as AppointmentAttendanceInput;
  const appointment = await appointmentService.markMyAppointmentAttendance(
    user,
    appointmentId,
    input.attendance,
  );
  res.status(200).json({ appointment });
};
