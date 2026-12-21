import "dotenv/config";

function readPort(value: string | undefined): number {
  const port = Number(value ?? "4000");
  if (!Number.isInteger(port) || port <= 0 || port > 65_535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }
  return port;
}

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: readPort(process.env.PORT),
  mongoUri: process.env.MONGODB_URI?.trim() || undefined,
  mongoDbName: process.env.MONGODB_DB_NAME?.trim() || "caresync",
  appOrigin: process.env.APP_ORIGIN?.trim() || "http://localhost:3000",
});

export function isProduction(): boolean {
  return env.nodeEnv === "production";
}

export function isDatabaseConfigured(): boolean {
  return Boolean(env.mongoUri);
}
