import type { NextFunction, Request, Response } from "express";
import { AppError } from "../lib/http-error.js";
import { isProduction } from "../config/env.js";

type ErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export function notFoundHandler(req: Request, res: Response): void {
  const body: ErrorBody = {
    error: {
      code: "NOT_FOUND",
      message: "The requested resource does not exist.",
    },
  };

  res.status(404).json(body);
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof AppError) {
    const body: ErrorBody = {
      error: {
        code: error.code,
        message: error.message,
      },
    };

    if (error.details !== undefined) {
      body.error.details = error.details;
    }

    res.status(error.statusCode).json(body);
    return;
  }

  console.error("Unhandled API error:", error);

  const body: ErrorBody = {
    error: {
      code: "INTERNAL_ERROR",
      message: isProduction()
        ? "An unexpected error occurred."
        : "An unexpected server error occurred.",
    },
  };

  res.status(500).json(body);
}
