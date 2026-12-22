import type { ObjectId } from "mongodb";

import type {
  DoctorApplication,
  VerificationBadge,
} from "../doctor-verification/doctor-verification.types.js";

export type UserRole = "PATIENT" | "DOCTOR" | "ADMIN";
export type AccountStatus = "Active" | "Suspended";
export type AuthProvider = "PASSWORD" | "GOOGLE";

export type UserDocument = {
  _id: ObjectId;
  name: string;
  email: string;
  passwordHash?: string;
  googleSub?: string;
  authProvider: AuthProvider;
  role: UserRole;
  accountStatus: AccountStatus;
  bio?: string | null;
  phone?: string | null;
  profileImageUrl: string | null;
  doctorApplication?: DoctorApplication | null;
  verificationBadge?: VerificationBadge | null;
  demo?: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type NewUserDocument = Omit<UserDocument, "_id">;

export type AuthenticatedUser = {
  id: ObjectId;
  name: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  bio: string | null;
  phone: string | null;
  profileImageUrl: string | null;
};

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  bio: string | null;
  phone: string | null;
  profileImageUrl: string | null;
};

function normalizeOptionalText(value: string | null | undefined): string | null {
  return typeof value === "string" ? value : null;
}

export function toAuthenticatedUser(user: UserDocument): AuthenticatedUser {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    accountStatus: user.accountStatus,
    bio: normalizeOptionalText(user.bio),
    phone: normalizeOptionalText(user.phone),
    profileImageUrl: user.profileImageUrl,
  };
}

export function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user._id.toHexString(),
    name: user.name,
    email: user.email,
    role: user.role,
    accountStatus: user.accountStatus,
    bio: normalizeOptionalText(user.bio),
    phone: normalizeOptionalText(user.phone),
    profileImageUrl: user.profileImageUrl,
  };
}
