import { isDatabaseConfigured } from "../config/env.js";
import { ensureUsersIndexes } from "../db/indexes.js";
import { closeMongoConnection, getDatabase } from "../db/mongo.js";
import { isDuplicateKeyError } from "../lib/mongo-errors.js";
import { hashPassword } from "../lib/password.js";
import {
  parseEmail,
  parseName,
  parsePassword,
} from "../modules/users/user.validation.js";
import {
  findUserByEmail,
  insertUser,
} from "../modules/users/users.repository.js";

const DEFAULT_ADMIN_NAME = "CareSync Admin";

async function seedAdmin(): Promise<void> {
  const emailValue = process.env.ADMIN_EMAIL;
  const passwordValue = process.env.ADMIN_PASSWORD;
  const nameValue = process.env.ADMIN_NAME?.trim() || DEFAULT_ADMIN_NAME;

  if (!emailValue?.trim() || !passwordValue) {
    throw new Error(
      "ADMIN_EMAIL and ADMIN_PASSWORD are required. Add them to api/.env before running seed:admin.",
    );
  }

  if (!isDatabaseConfigured()) {
    throw new Error(
      "MONGODB_URI is not configured. Add it to api/.env before running seed:admin.",
    );
  }

  const email = parseEmail(emailValue);
  const password = parsePassword(passwordValue);
  const name = parseName(nameValue);

  const database = await getDatabase();
  await ensureUsersIndexes(database);

  const existing = await findUserByEmail(email);
  if (existing) {
    if (existing.role === "ADMIN") {
      console.log(
        `An admin account already exists for ${email}. No changes were made.`,
      );
      return;
    }

    throw new Error(
      "An account with the configured ADMIN_EMAIL already exists with a non-admin role. Refusing to modify it.",
    );
  }

  const passwordHash = await hashPassword(password);
  const now = new Date();

  try {
    await insertUser({
      name,
      email,
      passwordHash,
      authProvider: "PASSWORD",
      role: "ADMIN",
      accountStatus: "Active",
      profileImageUrl: null,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      const racedAccount = await findUserByEmail(email);
      if (racedAccount?.role === "ADMIN") {
        console.log(
          `An admin account already exists for ${email}. No changes were made.`,
        );
        return;
      }

      throw new Error(
        "An account with the configured ADMIN_EMAIL already exists with a non-admin role. Refusing to modify it.",
      );
    }
    throw error;
  }

  console.log(`Admin account created for ${email}.`);
}

seedAdmin()
  .catch((error: unknown) => {
    console.error(
      "Admin seeding failed:",
      error instanceof Error ? error.message : "Unknown error",
    );
    process.exitCode = 1;
  })
  .finally(() => {
    void closeMongoConnection().catch(() => undefined);
  });
