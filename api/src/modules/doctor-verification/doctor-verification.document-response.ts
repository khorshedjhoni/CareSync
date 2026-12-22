import type { Request, Response } from "express";

import { AppError } from "../../lib/http-error.js";
import * as doctorVerificationDocumentsService from "./doctor-verification.documents.service.js";
import type { LicenseDocumentRecord } from "./doctor-verification.repository.js";

function buildContentDisposition(fileName: string): string {
  const asciiFallback = fileName
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/["\\]/g, "_");
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function sendLicenseDocument(
  res: Response,
  record: LicenseDocumentRecord,
): Promise<void> {
  const stream = await doctorVerificationDocumentsService.openLicenseDocumentStream(
    record,
  );

  stream.once("error", () => {
    if (!res.headersSent) {
      res.removeHeader("Content-Type");
      res.removeHeader("Content-Disposition");
      res.removeHeader("Cache-Control");
      res.status(404).json({
        error: {
          code: "NOT_FOUND",
          message: "The license document file could not be read.",
        },
      });
      return;
    }

    if (!res.writableEnded) {
      res.destroy();
    }
  });

  res.status(200);
  res.setHeader("Content-Type", record.mimeType);
  res.setHeader("Content-Disposition", buildContentDisposition(record.name));
  res.setHeader("Cache-Control", "no-store");
  stream.pipe(res);
}

export function requireAuthenticatedUser(req: Request) {
  if (!req.authUser) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }

  return req.authUser;
}
