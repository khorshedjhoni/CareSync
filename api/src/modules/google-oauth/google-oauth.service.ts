import {
  CodeChallengeMethod,
  OAuth2Client,
  type TokenPayload,
} from "google-auth-library";

import { AppError } from "../../lib/http-error.js";
import { isDuplicateKeyError } from "../../lib/mongo-errors.js";
import { getGoogleOAuthConfig } from "../../lib/security-config.js";
import {
  createSessionForUser,
  type AuthSession,
} from "../auth/auth.service.js";
import type { UserDocument } from "../users/user.types.js";
import { parseEmail } from "../users/user.validation.js";
import {
  findUserByEmail,
  findUserByGoogleSub,
  insertUser,
} from "../users/users.repository.js";
import {
  createPkcePair,
  createRandomToken,
  GOOGLE_OAUTH_FLOW_TTL_MS,
  issueFlowCookieValue,
  sanitizeReturnTo,
  timingSafeStringEqual,
  type GoogleOAuthFlow,
} from "./google-oauth.flow.js";
import type { UserRole } from "../users/user.types.js";

const GOOGLE_OAUTH_SCOPE = ["openid", "email", "profile"];
const GOOGLE_ISSUERS = new Set([
  "accounts.google.com",
  "https://accounts.google.com",
]);
const PROVIDER_TIMEOUT_MS = 10_000;

export type GoogleOAuthStart = {
  authorizationUrl: string;
  flowCookieValue: string;
};

export type GoogleOAuthCallbackInput = {
  code: string;
  state: string;
  flow: GoogleOAuthFlow;
};

export type GoogleOAuthResult = {
  session: AuthSession;
  returnTo: string;
};

function oauthError(
  code: string,
  message: string,
  statusCode = 400,
): AppError {
  return new AppError(statusCode, code, message);
}

function emailConflictError(): AppError {
  return oauthError(
    "OAUTH_EMAIL_CONFLICT",
    "An account with this email already exists. Sign in with your email and password instead.",
    409,
  );
}

function createOAuthClient(
  config: ReturnType<typeof getGoogleOAuthConfig>,
): OAuth2Client {
  return new OAuth2Client({
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    redirectUri: config.redirectUri,
    transporterOptions: { timeout: PROVIDER_TIMEOUT_MS },
  });
}

function replaceControlCharactersWithSpaces(value: string): string {
  let result = "";

  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    result += code <= 0x1f || code === 0x7f ? " " : character;
  }

  return result;
}

function deriveDisplayName(rawName: unknown, email: string): string {
  const cleanup = (value: string): string =>
    replaceControlCharactersWithSpaces(value).replace(/\s+/g, " ").trim();

  if (typeof rawName === "string") {
    const cleaned = Array.from(cleanup(rawName));
    if (cleaned.length >= 2) {
      const trimmed = (cleaned.slice(0, 100).join("").trim() || "CareSync Patient");
      if (Array.from(trimmed).length >= 2) {
        return trimmed;
      }
    }
  }

  const localPart = email.split("@")[0] ?? "";
  const fallback = Array.from(cleanup(localPart.replace(/[._-]+/g, " ")));
  if (fallback.length >= 2) {
    const trimmed = (fallback.slice(0, 100).join("").trim() || "CareSync Patient");
    if (Array.from(trimmed).length >= 2) {
      return trimmed;
    }
  }

  return "CareSync Patient";
}

function dashboardPathForRole(role: UserRole): string {
  switch (role) {
    case "ADMIN":
      return "/dashboard/admin";
    case "DOCTOR":
      return "/dashboard/operator";
    case "PATIENT":
    default:
      return "/dashboard/patient";
  }
}

function dashboardRoleForPath(path: string): UserRole | null {
  const withoutHash = path.split("#", 1)[0] ?? path;
  const pathname = withoutHash.split("?", 1)[0] ?? "/";
  const safePath = pathname || "/";
  if (safePath === "/dashboard/admin" || safePath.startsWith("/dashboard/admin/")) {
    return "ADMIN";
  }
  if (safePath === "/dashboard/operator" || safePath.startsWith("/dashboard/operator/")) {
    return "DOCTOR";
  }
  if (safePath === "/dashboard/patient" || safePath.startsWith("/dashboard/patient/")) {
    return "PATIENT";
  }
  return null;
}

function resolveReturnToForRole(role: UserRole, returnTo: string): string {
  if (!returnTo || returnTo === "/") {
    return dashboardPathForRole(role);
  }

  const dashboardRole = dashboardRoleForPath(returnTo);
  if (dashboardRole) {
    return dashboardRole === role ? returnTo : dashboardPathForRole(role);
  }

  return returnTo;
}

function assertUserCanUseGoogle(user: UserDocument): void {
  if (user.accountStatus !== "Active") {
    throw oauthError(
      "OAUTH_ACCOUNT_SUSPENDED",
      "This account is not active.",
      403,
    );
  }

  if (
    user.role === "ADMIN" ||
    user.authProvider !== "GOOGLE" ||
    !user.googleSub
  ) {
    throw oauthError(
      "OAUTH_NOT_ALLOWED",
      "Google sign-in is not available for this account.",
      403,
    );
  }
}

async function resolveGoogleUser(identity: {
  sub: string;
  email: string;
  name: string;
}): Promise<UserDocument> {
  const existingBySub = await findUserByGoogleSub(identity.sub);
  if (existingBySub) {
    assertUserCanUseGoogle(existingBySub);
    return existingBySub;
  }

  const existingByEmail = await findUserByEmail(identity.email);
  if (existingByEmail) {
    throw emailConflictError();
  }

  const now = new Date();

  try {
    return await insertUser({
      name: identity.name,
      email: identity.email,
      googleSub: identity.sub,
      authProvider: "GOOGLE",
      role: "PATIENT",
      accountStatus: "Active",
      bio: null,
      phone: null,
      profileImageUrl: null,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }

    const racedBySub = await findUserByGoogleSub(identity.sub);
    if (racedBySub) {
      assertUserCanUseGoogle(racedBySub);
      return racedBySub;
    }

    const racedByEmail = await findUserByEmail(identity.email);
    if (racedByEmail) {
      throw emailConflictError();
    }

    throw error;
  }
}

export function startGoogleOAuth(returnToValue: unknown): GoogleOAuthStart {
  const config = getGoogleOAuthConfig();
  const client = createOAuthClient(config);
  const { codeVerifier, codeChallenge } = createPkcePair();
  const now = Date.now();

  const flow: GoogleOAuthFlow = {
    state: createRandomToken(),
    nonce: createRandomToken(),
    codeVerifier,
    returnTo: sanitizeReturnTo(returnToValue),
    issuedAt: now,
    expiresAt: now + GOOGLE_OAUTH_FLOW_TTL_MS,
  };

  const authorizationUrl = client.generateAuthUrl({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    access_type: "online",
    scope: GOOGLE_OAUTH_SCOPE,
    include_granted_scopes: false,
    prompt: "select_account",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: codeChallenge,
    code_challenge_method: CodeChallengeMethod.S256,
  });

  return {
    authorizationUrl,
    flowCookieValue: issueFlowCookieValue(flow),
  };
}

export async function completeGoogleOAuth(
  input: GoogleOAuthCallbackInput,
): Promise<GoogleOAuthResult> {
  if (!timingSafeStringEqual(input.state, input.flow.state)) {
    throw oauthError(
      "OAUTH_STATE_MISMATCH",
      "We couldn't verify this Google sign-in response. Please try again.",
    );
  }

  const config = getGoogleOAuthConfig();
  const client = createOAuthClient(config);

  let idToken: string | null | undefined;
  try {
    const tokenResponse = await client.getToken({
      code: input.code,
      codeVerifier: input.flow.codeVerifier,
    });
    idToken = tokenResponse.tokens.id_token;
  } catch {
    console.error("Google OAuth token exchange failed.");
    throw oauthError(
      "OAUTH_EXCHANGE_FAILED",
      "We couldn't complete Google sign-in. Please try again.",
      502,
    );
  }

  if (typeof idToken !== "string" || idToken.length === 0) {
    console.error("Google OAuth response did not include an ID token.");
    throw oauthError(
      "OAUTH_EXCHANGE_FAILED",
      "We couldn't complete Google sign-in. Please try again.",
      502,
    );
  }

  let payload: TokenPayload | undefined;
  try {
    const ticket = await client.verifyIdToken({
      idToken,
      audience: config.clientId,
    });
    payload = ticket.getPayload();
  } catch {
    console.error("Google OAuth ID token verification failed.");
    throw oauthError(
      "OAUTH_EXCHANGE_FAILED",
      "We couldn't verify your Google sign-in. Please try again.",
      502,
    );
  }

  if (!payload) {
    throw oauthError(
      "OAUTH_EXCHANGE_FAILED",
      "We couldn't verify your Google sign-in. Please try again.",
      502,
    );
  }

  if (typeof payload.iss !== "string" || !GOOGLE_ISSUERS.has(payload.iss)) {
    throw oauthError(
      "OAUTH_EXCHANGE_FAILED",
      "We couldn't verify your Google sign-in. Please try again.",
      502,
    );
  }

  if (
    typeof payload.nonce !== "string" ||
    !timingSafeStringEqual(payload.nonce, input.flow.nonce)
  ) {
    throw oauthError(
      "OAUTH_STATE_MISMATCH",
      "We couldn't verify this Google sign-in response. Please try again.",
    );
  }

  if (payload.email_verified !== true) {
    throw oauthError(
      "OAUTH_EMAIL_UNVERIFIED",
      "Your Google account email address could not be verified.",
      403,
    );
  }

  let email: string;
  try {
    email = parseEmail(payload.email);
  } catch {
    throw oauthError(
      "OAUTH_EMAIL_UNVERIFIED",
      "Your Google account email address could not be verified.",
      403,
    );
  }

  if (
    typeof payload.sub !== "string" ||
    payload.sub.length === 0 ||
    payload.sub.length > 255 ||
    /\s/.test(payload.sub)
  ) {
    throw oauthError(
      "OAUTH_EXCHANGE_FAILED",
      "We couldn't verify your Google sign-in. Please try again.",
      502,
    );
  }

  const user = await resolveGoogleUser({
    sub: payload.sub,
    email,
    name: deriveDisplayName(payload.name, email),
  });

  return {
    session: createSessionForUser(user),
    returnTo: resolveReturnToForRole(user.role, input.flow.returnTo),
  };
}
