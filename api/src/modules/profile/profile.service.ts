import { AppError } from "../../lib/http-error.js";
import { updateUserById } from "../users/users.repository.js";
import {
  toPublicUser,
  type AuthenticatedUser,
  type PublicUser,
} from "../users/user.types.js";
import { uploadAvatarToImgBb } from "./imgbb.service.js";
import type {
  ProfileUpdateInput,
  ValidatedAvatar,
} from "./profile.validation.js";

export async function updateUserProfile(
  user: AuthenticatedUser,
  input: ProfileUpdateInput,
): Promise<PublicUser> {
  const updates: {
    name?: string;
    bio?: string | null;
    phone?: string | null;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (input.name !== undefined) {
    updates.name = input.name;
  }

  if (input.bio !== undefined) {
    updates.bio = input.bio;
  }

  if (input.phone !== undefined) {
    updates.phone = input.phone;
  }

  const updated = await updateUserById(user.id, updates);
  if (!updated) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }

  return toPublicUser(updated);
}

export async function updateUserAvatar(
  user: AuthenticatedUser,
  avatar: ValidatedAvatar,
): Promise<PublicUser> {
  const avatarUrl = await uploadAvatarToImgBb(avatar);

  const updated = await updateUserById(user.id, {
    profileImageUrl: avatarUrl,
    updatedAt: new Date(),
  });

  if (!updated) {
    throw new AppError(401, "UNAUTHENTICATED", "Authentication is required.");
  }

  return toPublicUser(updated);
}
