import {
  ObjectId,
  type ClientSession,
  type Collection,
} from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import type { NewUserDocument, UserDocument } from "./user.types.js";
import type {
  DoctorApplication,
  VerificationBadge,
} from "../doctor-verification/doctor-verification.types.js";
import type { AccountStatus, UserRole } from "./user.types.js";

export const USERS_COLLECTION = "users";

async function usersCollection(): Promise<Collection<UserDocument>> {
  const database = await getDatabase();
  return database.collection<UserDocument>(USERS_COLLECTION);
}

export async function findUserByEmail(
  email: string,
): Promise<UserDocument | null> {
  const collection = await usersCollection();
  return collection.findOne({ email });
}

export async function findUserById(
  id: ObjectId,
  session?: ClientSession,
): Promise<UserDocument | null> {
  const collection = await usersCollection();
  if (session) {
    return collection.findOne({ _id: id }, { session });
  }
  return collection.findOne({ _id: id });
}

export async function findUserByGoogleSub(
  googleSub: string,
): Promise<UserDocument | null> {
  const collection = await usersCollection();
  return collection.findOne({ googleSub });
}

export type UserUpdateFields = {
  name?: string;
  bio?: string | null;
  phone?: string | null;
  profileImageUrl?: string | null;
  doctorApplication?: DoctorApplication | null;
  verificationBadge?: VerificationBadge | null;
  updatedAt: Date;
};

export async function updateUserById(
  id: ObjectId,
  updates: UserUpdateFields,
): Promise<UserDocument | null> {
  const collection = await usersCollection();
  return collection.findOneAndUpdate(
    { _id: id },
    { $set: updates },
    { returnDocument: "after" },
  );
}

export async function insertUser(
  user: NewUserDocument,
): Promise<UserDocument> {
  const collection = await usersCollection();
  const document: UserDocument = { _id: new ObjectId(), ...user };
  await collection.insertOne(document);
  return document;
}

export type UserListFilters = {
  search?: string;
  role?: UserRole;
  accountStatus?: AccountStatus;
};

export async function listUsers(filters: UserListFilters): Promise<UserDocument[]> {
  const collection = await usersCollection();
  const query: Record<string, unknown> = {};
  if (filters.role) query.role = filters.role;
  if (filters.accountStatus) query.accountStatus = filters.accountStatus;
  if (filters.search) {
    const q = filters.search.trim();
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ];
    }
  }
  return collection.find(query).sort({ createdAt: -1 }).limit(100).toArray();
}

export async function countActiveAdmins(): Promise<number> {
  const collection = await usersCollection();
  return collection.countDocuments({ role: "ADMIN", accountStatus: "Active" });
}

export async function updateUserStatusById(id: ObjectId, accountStatus: AccountStatus, updatedAt: Date): Promise<UserDocument | null> {
  const collection = await usersCollection();
  return collection.findOneAndUpdate({ _id: id }, { $set: { accountStatus, updatedAt } }, { returnDocument: "after" });
}

export async function updateUserRoleById(id: ObjectId, role: UserRole, updatedAt: Date): Promise<UserDocument | null> {
  const collection = await usersCollection();
  return collection.findOneAndUpdate({ _id: id }, { $set: { role, updatedAt } }, { returnDocument: "after" });
}
