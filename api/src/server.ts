import app from "./app.js";
import { env } from "./config/env.js";
import { closeMongoConnection } from "./db/mongo.js";

const server = app.listen(env.port, () => {
  console.log(`CareSync API listening on http://localhost:${env.port}`);
});

function shutdown(signal: string): void {
  console.log(`Received ${signal}. Shutting down CareSync API.`);
  server.close(() => {
    void closeMongoConnection()
      .catch((error: unknown) => {
        console.error("Failed to close MongoDB connection:", error);
      })
      .finally(() => {
        process.exit(0);
      });
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
