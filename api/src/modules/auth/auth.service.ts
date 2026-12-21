import { AppError } from "../../lib/http-error.js";
import { signSessionToken } from "../../lib/jwt.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import { isDuplicateKeyError } from "../../lib/mongo-errors.js";
import {
  findUserByEmail,
  insertUser,
} from "../users/users.repository.js";
import {
  toPublicUser,
  type AuthenticatedUser,
  type PublicUser,
  type UserDocument,
} from "../users/user.types.js";
import type { LoginInput, RegisterInput } from "./auth.validation.js";

// A fixed, valid bcrypt hash used only to keep login timing similar when no
// matching account exists. It is not associated with any account.
const DUMMY_PASSWORD_HASH =
  "$2b$12$kbWROxh2KehqF2X99xIC8uKf8BNKS8aFI4R.HT4yDbaDbBblE3vMG";

export type AuthSession = {
  user: PublicUser;
  token: string;
  expiresInSeconds: number;
};

export function createSessionForUser(user: UserDocument): AuthSession {
  const { token, expiresInSeconds } = signSessionToken(user._id);
  return {
    user: toPublicUser(user),
    token,
    expiresInSeconds,
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthSession> {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new AppError(
      409,
      "EMAIL_IN_USE",
      "An account with this email already exists.",
      { field: "email" },
    );
  }

  const passwordHash = await hashPassword(input.password);
  const now = new Date();

  let user: UserDocument;
  try {
    user = await insertUser({
      name: input.name,
      email: input.email,
      passwordHash,
      authProvider: "PASSWORD",
      role: input.role,
      accountStatus: "Active",
      bio: null,
      phone: null,
      profileImageUrl: input.profileImageUrl,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(
        409,
        "EMAIL_IN_USE",
        "An account with this email already exists.",
        { field: "email" },
      );
    }
    throw error;
  }

  return createSessionForUser(user);
}

export async function loginUser(input: LoginInput): Promise<AuthSession> {
  const user = await findUserByEmail(input.email);
  const passwordMatches = await verifyPassword(
    input.password,
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
  );

  if (!user || !user.passwordHash || !passwordMatches) {
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Invalid email or password.",
    );
  }

  if (user.accountStatus !== "Active") {
    throw new AppError(
      403,
      "ACCOUNT_SUSPENDED",
      "This account is not active.",
    );
  }

  return createSessionForUser(user);
}

export function getCurrentUser(user: AuthenticatedUser): PublicUser {
  return {
    id: user.id.toHexString(),
    name: user.name,
    email: user.email,
    role: user.role,
    accountStatus: user.accountStatus,
    bio: user.bio,
    phone: user.phone,
    profileImageUrl: user.profileImageUrl,
  };
}
