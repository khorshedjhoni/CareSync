import type { RequestHandler } from "express";

import { parseObjectIdParam } from "../../lib/object-id.js";
import * as doctorVerificationService from "./doctor-verification.service.js";
import * as doctorVerificationDocumentsService from "./doctor-verification.documents.service.js";
import {
  requireAuthenticatedUser,
  sendLicenseDocument,
} from "./doctor-verification.document-response.js";
import type { DoctorApplicationInput } from "./doctor-verification.types.js";
import type { ValidatedLicenseDocument } from "./doctor-verification.validation.js";

export const getMyApplicationHandler: RequestHandler = async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const application = await doctorVerificationService.getMyApplication(user.id);
  res.status(200).json({ application });
};

export const saveMyApplicationHandler: RequestHandler = async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const input = res.locals.validatedBody as DoctorApplicationInput;
  const application = await doctorVerificationService.saveMyApplication(
    user.id,
    input,
  );
  res.status(200).json({ application });
};

export const submitMyApplicationHandler: RequestHandler = async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const application = await doctorVerificationService.submitMyApplication(user.id);
  res.status(200).json({ application });
};

export const listMyLicenseDocumentsHandler: RequestHandler = async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const documents = await doctorVerificationDocumentsService.listMyLicenseDocuments(
    user.id,
  );
  res.status(200).json({ documents });
};

export const uploadLicenseDocumentHandler: RequestHandler = async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const input = res.locals.validatedBody as ValidatedLicenseDocument;
  const document = await doctorVerificationDocumentsService.uploadLicenseDocument(
    user.id,
    input,
  );
  res.status(201).json({ document });
};

export const getLicenseDocumentHandler: RequestHandler = async (req, res) => {
  const user = requireAuthenticatedUser(req);
  const documentId = parseObjectIdParam(req.params.documentId);
  const record = await doctorVerificationDocumentsService.getLicenseDocumentForAccess(
    documentId,
    { id: user.id, role: user.role },
  );

  await sendLicenseDocument(res, record);
};
