import type { Db } from "mongodb";

import { RATE_LIMITS_COLLECTION } from "../modules/rate-limit/rate-limit.repository.js";
import { USERS_COLLECTION } from "../modules/users/users.repository.js";
import type { UserDocument } from "../modules/users/user.types.js";

export async function ensureUsersIndexes(database: Db): Promise<void> {
  await database.collection<UserDocument>(USERS_COLLECTION).createIndexes([
    {
      key: { email: 1 },
      name: "users_email_unique",
      unique: true,
    },
    {
      key: { googleSub: 1 },
      name: "users_google_sub_unique",
      unique: true,
      sparse: true,
    },
    {
      key: { role: 1, accountStatus: 1 },
      name: "users_role_account_status",
    },
  ]);
}

export async function ensureRateLimitIndexes(database: Db): Promise<void> {
  await database.collection(RATE_LIMITS_COLLECTION).createIndexes([
    {
      key: { expiresAt: 1 },
      name: "rate_limits_expires_at_ttl",
      expireAfterSeconds: 0,
    },
  ]);
}

export async function ensureDatabaseIndexes(database: Db): Promise<void> {
  await ensureUsersIndexes(database);
  await ensureRateLimitIndexes(database);
}
