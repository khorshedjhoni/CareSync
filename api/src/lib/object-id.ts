import { ObjectId } from "mongodb";

import { AppError } from "./http-error.js";

export function parseObjectIdParam(
  value: string | string[] | undefined,
): ObjectId {
  if (typeof value !== "string" || !ObjectId.isValid(value)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "A valid identifier is required.",
    );
  }

  return new ObjectId(value);
}
