import type { ObjectId } from "mongodb";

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
  profileImageUrl: string | null;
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
  profileImageUrl: string | null;
};

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  profileImageUrl: string | null;
};

export function toAuthenticatedUser(user: UserDocument): AuthenticatedUser {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    accountStatus: user.accountStatus,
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
    profileImageUrl: user.profileImageUrl,
  };
}
