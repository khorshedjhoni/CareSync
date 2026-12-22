import { ObjectId, type Collection, type Filter } from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import type { UserDocument } from "../users/user.types.js";
import type { DoctorApplication } from "./doctor-verification.types.js";

export const LICENSE_DOCUMENTS_COLLECTION = "licenseDocuments";

export type LicenseDocumentRecord = {
  _id: ObjectId;
  gridFileId: string;
  ownerId: string;
  documentType: string;
  applicationId: string;
  name: string;
  mimeType: string;
  size: number;
  demo?: boolean;
  uploadedAt: Date;
};

async function licenseDocumentsCollection(): Promise<Collection<LicenseDocumentRecord>> {
  const database = await getDatabase();
  return database.collection<LicenseDocumentRecord>(LICENSE_DOCUMENTS_COLLECTION);
}

export async function findLicenseDocumentById(
  id: ObjectId,
): Promise<LicenseDocumentRecord | null> {
  const collection = await licenseDocumentsCollection();
  return collection.findOne({ _id: id });
}

export async function insertLicenseDocument(
  record: Omit<LicenseDocumentRecord, "_id">,
): Promise<LicenseDocumentRecord> {
  const collection = await licenseDocumentsCollection();
  const document: LicenseDocumentRecord = { _id: new ObjectId(), ...record };
  await collection.insertOne(document);
  return document;
}

export async function findLicenseDocumentsByOwner(
  ownerId: string,
): Promise<LicenseDocumentRecord[]> {
  const collection = await licenseDocumentsCollection();
  return collection.find({ ownerId }).sort({ uploadedAt: -1 }).toArray();
}

export async function findSubmittedApplications(): Promise<UserDocument[]> {
  const database = await getDatabase();
  return database
    .collection<UserDocument>("users")
    .find({
      role: "DOCTOR",
      "doctorApplication.submittedAt": { $ne: null },
    })
    .sort({ "doctorApplication.submittedAt": -1 })
    .toArray();
}

export async function findUserByApplicationId(
  applicationId: string,
): Promise<UserDocument | null> {
  const database = await getDatabase();
  return database
    .collection<UserDocument>("users")
    .findOne({ "doctorApplication.applicationId": applicationId });
}

export async function saveDoctorApplicationForDoctor(
  id: ObjectId,
  expectedRevision: number | null,
  application: DoctorApplication,
): Promise<UserDocument | null> {
  const database = await getDatabase();
  const filter: Filter<UserDocument> =
    expectedRevision === null
      ? { _id: id, role: "DOCTOR", doctorApplication: null }
      : {
          _id: id,
          role: "DOCTOR",
          "doctorApplication.status": { $ne: "Approved" },
          "doctorApplication.revision": expectedRevision,
        };

  return database
    .collection<UserDocument>("users")
    .findOneAndUpdate(
      filter,
      { $set: { doctorApplication: application, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
}

export async function saveDoctorApplicationForReview(
  id: ObjectId,
  expectedRevision: number,
  application: DoctorApplication,
): Promise<UserDocument | null> {
  const database = await getDatabase();
  const filter: Filter<UserDocument> = {
    _id: id,
    role: "DOCTOR",
    "doctorApplication.status": "Pending",
    "doctorApplication.revision": expectedRevision,
  };

  return database
    .collection<UserDocument>("users")
    .findOneAndUpdate(
      filter,
      { $set: { doctorApplication: application, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
}
