import jwt from "jsonwebtoken";
import { ObjectId } from "mongodb";

import { getSessionConfig } from "./security-config.js";

const SESSION_ISSUER = "caresync-api";
const SESSION_AUDIENCE = "caresync-web";
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

export type SignedSessionToken = {
  token: string;
  expiresInSeconds: number;
};

export function signSessionToken(userId: ObjectId): SignedSessionToken {
  const { secret, expiresInSeconds } = getSessionConfig();
  const token = jwt.sign({}, secret, {
    algorithm: "HS256",
    subject: userId.toHexString(),
    issuer: SESSION_ISSUER,
    audience: SESSION_AUDIENCE,
    expiresIn: expiresInSeconds,
  });

  return { token, expiresInSeconds };
}

export function verifySessionToken(token: string): ObjectId | null {
  const { secret } = getSessionConfig();

  try {
    const payload = jwt.verify(token, secret, {
      algorithms: ["HS256"],
      issuer: SESSION_ISSUER,
      audience: SESSION_AUDIENCE,
    });

    if (
      typeof payload !== "object" ||
      payload === null ||
      typeof payload.sub !== "string" ||
      !OBJECT_ID_PATTERN.test(payload.sub)
    ) {
      return null;
    }

    return new ObjectId(payload.sub);
  } catch {
    return null;
  }
}
