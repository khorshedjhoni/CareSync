import type { RequestHandler } from "express";

import { findUserById } from "../modules/users/users.repository.js";
import { AppError } from "../lib/http-error.js";

export const requireEligibleDoctor: RequestHandler = async (
  req,
  _res,
  next,
) => {
  try {
    if (!req.authUser) {
      throw new AppError(
        401,
        "UNAUTHENTICATED",
        "Authentication is required.",
      );
    }

    const user = await findUserById(req.authUser.id);
    if (!user) {
      throw new AppError(
        401,
        "UNAUTHENTICATED",
        "Authentication is required.",
      );
    }

    if (user.role !== "DOCTOR") {
      throw new AppError(
        403,
        "FORBIDDEN",
        "This resource requires an approved doctor.",
      );
    }

    if (user.accountStatus !== "Active") {
      throw new AppError(
        403,
        "ACCOUNT_SUSPENDED",
        "This account is not active.",
      );
    }

    if (user.doctorApplication?.status !== "Approved") {
      throw new AppError(
        403,
        "INELIGIBLE_DOCTOR",
        "This doctor is not eligible for this resource.",
      );
    }

    next();
  } catch (error) {
    next(error);
  }
};
