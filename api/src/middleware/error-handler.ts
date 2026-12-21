import type { NextFunction, Request, Response } from "express";
import { isProduction } from "../config/env.js";
import { AppError } from "../lib/http-error.js";

type ErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

type BodyParserError = Error & {
  status?: number;
  type?: string;
};

export function notFoundHandler(_req: Request, res: Response): void {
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
    if (error.headers) {
      for (const [name, value] of Object.entries(error.headers)) {
        res.setHeader(name, value);
      }
    }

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

  const parserError = error as BodyParserError;
  if (parserError.type === "entity.parse.failed") {
    res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "The request body is not valid JSON.",
      },
    } satisfies ErrorBody);
    return;
  }

  if (parserError.type === "entity.too.large") {
    res.status(413).json({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "The request body is too large.",
      },
    } satisfies ErrorBody);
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
