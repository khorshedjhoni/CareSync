import "dotenv/config";

function readPort(value: string | undefined): number {
  const port = Number(value ?? "4000");
  if (!Number.isInteger(port) || port <= 0 || port > 65_535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }
  return port;
}

function readAppOrigin(value: string | undefined): string {
  const candidate = value?.trim() || "http://localhost:3000";
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new Error("APP_ORIGIN must be a valid absolute URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("APP_ORIGIN must use http or https.");
  }

  if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new Error("APP_ORIGIN must contain only a scheme, host, and optional port.");
  }

  return url.origin;
}

function readOptionalHttpsUrl(name: string, value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    console.warn(`[config] Ignoring invalid ${name} (expected absolute https URL); using fallback.`);
    return undefined;
  }

  if (url.protocol !== "https:" || url.username || url.password) {
    console.warn(`[config] Ignoring invalid ${name} (expected absolute https URL); using fallback.`);
    return undefined;
  }

  return url.toString();
}

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: readPort(process.env.PORT),
  mongoUri: process.env.MONGODB_URI?.trim() || undefined,
  mongoDbName: process.env.MONGODB_DB_NAME?.trim() || "caresync",
  appOrigin: readAppOrigin(process.env.APP_ORIGIN),
  jwtSecret: process.env.JWT_SECRET?.trim() || undefined,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || "7d",
  googleClientId: process.env.GOOGLE_CLIENT_ID?.trim() || undefined,
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET?.trim() || undefined,
  googleOAuthRedirectUri:
    process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim() || undefined,
  imgbbApiKey: process.env.IMGBB_API_KEY?.trim() || undefined,
  stripeSecretKey: process.env.STRIPE_SECRET_KEY?.trim() || undefined,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET?.trim() || undefined,
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || undefined,
  geminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
  publicContactEmail: process.env.PUBLIC_CONTACT_EMAIL?.trim() || undefined,
  publicContactPhone: process.env.PUBLIC_CONTACT_PHONE?.trim() || undefined,
  publicContactAddress: process.env.PUBLIC_CONTACT_ADDRESS?.trim() || undefined,
  publicEmergencyPhone: process.env.PUBLIC_EMERGENCY_PHONE?.trim() || undefined,
  publicEmergencyAddress: process.env.PUBLIC_EMERGENCY_ADDRESS?.trim() || undefined,
  publicSocialXUrl: readOptionalHttpsUrl("PUBLIC_SOCIAL_X_URL", process.env.PUBLIC_SOCIAL_X_URL),
  publicSocialFacebookUrl: readOptionalHttpsUrl("PUBLIC_SOCIAL_FACEBOOK_URL", process.env.PUBLIC_SOCIAL_FACEBOOK_URL),
  publicSocialWhatsappUrl: readOptionalHttpsUrl("PUBLIC_SOCIAL_WHATSAPP_URL", process.env.PUBLIC_SOCIAL_WHATSAPP_URL),
});

export function isProduction(): boolean {
  return env.nodeEnv === "production";
}

export function isDatabaseConfigured(): boolean {
  return Boolean(env.mongoUri);
}

export function isStripeConfigured(): boolean {
  return Boolean(env.stripeSecretKey);
}

export function isStripeWebhookConfigured(): boolean {
  return Boolean(env.stripeSecretKey && env.stripeWebhookSecret);
}

export function isGeminiConfigured(): boolean {
  return Boolean(env.geminiApiKey);
}
