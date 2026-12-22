import { ObjectId, GridFSBucket, type GridFSBucketReadStream } from "mongodb";

import { AppError } from "../../lib/http-error.js";
import { getDatabase } from "../../db/mongo.js";
import { findUserById } from "../users/users.repository.js";
import {
  findLicenseDocumentById,
  findLicenseDocumentsByOwner,
  insertLicenseDocument,
} from "./doctor-verification.repository.js";
import type { LicenseDocumentRecord } from "./doctor-verification.repository.js";
import type { UserRole } from "../users/user.types.js";
import type { ValidatedLicenseDocument } from "./doctor-verification.validation.js";

const LICENSE_DOCUMENTS_BUCKET = "licenseDocuments";

type AccessRequester = {
  id: ObjectId;
  role: UserRole;
};

export async function getLicenseDocumentsBucket(): Promise<GridFSBucket> {
  const database = await getDatabase();
  return new GridFSBucket(database, { bucketName: LICENSE_DOCUMENTS_BUCKET });
}

export async function uploadLicenseDocument(
  userId: ObjectId,
  input: ValidatedLicenseDocument,
): Promise<LicenseDocumentRecord> {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError(
      401,
      "UNAUTHENTICATED",
      "Authentication is required.",
    );
  }

  if (!user.doctorApplication) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Save the application details before uploading license documents.",
    );
  }

  const now = new Date();
  const bucket = await getLicenseDocumentsBucket();
  const uploadStream = bucket.openUploadStream(input.fileName, {
    metadata: {
      ownerId: userId.toHexString(),
      documentType: "License",
      applicationId: user.doctorApplication.applicationId,
      name: input.fileName,
      mimeType: input.mimeType,
      size: input.bytes.length,
      uploadedAt: now,
    },
  });

  await new Promise<void>((resolve, reject) => {
    uploadStream.once("error", reject);
    uploadStream.once("finish", () => resolve());
    uploadStream.write(input.bytes);
    uploadStream.end();
  });

  const gridFileId = uploadStream.id;
  if (!gridFileId) {
    throw new AppError(
      502,
      "DOCUMENT_UPLOAD_FAILED",
      "The license document could not be stored.",
    );
  }

  const record: Omit<LicenseDocumentRecord, "_id"> = {
    gridFileId: gridFileId.toHexString(),
    ownerId: userId.toHexString(),
    documentType: "License",
    applicationId: user.doctorApplication.applicationId,
    name: input.fileName,
    mimeType: input.mimeType,
    size: input.bytes.length,
    uploadedAt: now,
  };

  return insertLicenseDocument(record);
}

export async function listMyLicenseDocuments(
  userId: ObjectId,
): Promise<LicenseDocumentRecord[]> {
  return findLicenseDocumentsByOwner(userId.toHexString());
}

export async function listLicenseDocumentsForReview(
  userId: ObjectId,
): Promise<LicenseDocumentRecord[]> {
  return findLicenseDocumentsByOwner(userId.toHexString());
}

export async function getLicenseDocumentForAccess(
  documentId: ObjectId,
  requester: AccessRequester,
): Promise<LicenseDocumentRecord> {
  const record = await findLicenseDocumentById(documentId);
  if (!record) {
    throw new AppError(
      404,
      "NOT_FOUND",
      "This license document does not exist.",
    );
  }

  const isOwner = record.ownerId === requester.id.toHexString();
  if (!isOwner && requester.role !== "ADMIN") {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You do not have permission to access this document.",
    );
  }

  return record;
}

export async function openLicenseDocumentStream(
  record: LicenseDocumentRecord,
): Promise<GridFSBucketReadStream> {
  const bucket = await getLicenseDocumentsBucket();
  return bucket.openDownloadStream(new ObjectId(record.gridFileId));
}
