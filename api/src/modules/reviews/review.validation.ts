import type { RequestHandler } from "express";

import { ensurePlainObject, rejectUnknownFields, validationError } from "../users/user.validation.js";

const FIELDS = ["rating", "comment"] as const;

export type ReviewCreateInput = {
  rating: number;
  comment: string | null;
};

export function parseReviewCreateInput(value: unknown): ReviewCreateInput {
  const input = ensurePlainObject(value);
  rejectUnknownFields(input, FIELDS);

  const rating = input.rating;
  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw validationError("Rating must be an integer from 1 to 5.", "rating");
  }

  let comment: string | null = null;
  if (input.comment !== undefined && input.comment !== null && input.comment !== "") {
    if (typeof input.comment !== "string") {
      throw validationError("Comment must be text.", "comment");
    }
    const trimmed = input.comment.trim();
    if (trimmed.length > 1000) {
      throw validationError("Comment is too long.", "comment");
    }
    comment = trimmed || null;
  }

  return { rating, comment };
}

export const validateReviewCreateInput: RequestHandler = (_req, res, next) => {
  try {
    res.locals.validatedBody = parseReviewCreateInput(_req.body);
    next();
  } catch (error) {
    next(error);
  }
};
