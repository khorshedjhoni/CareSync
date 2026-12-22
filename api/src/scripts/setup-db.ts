import { isDatabaseConfigured } from "../config/env.js";
import { ensureDatabaseIndexes } from "../db/indexes.js";
import { closeMongoConnection, getDatabase } from "../db/mongo.js";
import { seedDefaultTaxonomy } from "../modules/taxonomy/taxonomy.service.js";

async function setupDatabase(): Promise<void> {
  if (!isDatabaseConfigured()) {
    throw new Error(
      "MONGODB_URI is not configured. Add it to api/.env before running db:setup.",
    );
  }

  const database = await getDatabase();
  await database.command({ ping: 1 });
  await ensureDatabaseIndexes(database);

  const userIndexes = await database.collection("users").indexes();
  const rateLimitIndexes = await database.collection("rateLimits").indexes();
  const slotIndexes = await database.collection("slots").indexes();
  const scheduleVersionIndexes = await database
    .collection("scheduleVersions")
    .indexes();
  const appointmentIndexes = await database
    .collection("appointments")
    .indexes();
  const paymentIndexes = await database
    .collection("payments")
    .indexes();

  const taxonomy = await seedDefaultTaxonomy();

  console.log(`CareSync database "${database.databaseName}" is ready.`);
  console.log(
    `Users indexes: ${userIndexes.map((index) => index.name ?? "(unnamed)").join(", ")}`,
  );
  console.log(
    `Rate limit indexes: ${rateLimitIndexes.map((index) => index.name ?? "(unnamed)").join(", ")}`,
  );
  console.log(
    `Slot indexes: ${slotIndexes.map((index) => index.name ?? "(unnamed)").join(", ")}`,
  );
  console.log(
    `Schedule version indexes: ${scheduleVersionIndexes.map((index) => index.name ?? "(unnamed)").join(", ")}`,
  );
  console.log(
    `Appointment indexes: ${appointmentIndexes.map((index) => index.name ?? "(unnamed)").join(", ")}`,
  );
  console.log(
    `Payment indexes: ${paymentIndexes.map((index) => index.name ?? "(unnamed)").join(", ")}`,
  );
  console.log(
    `Taxonomy: ${taxonomy.departments} departments and ${taxonomy.conditions} conditions seeded.`,
  );
}

setupDatabase()
  .catch((error: unknown) => {
    console.error(
      "Database setup failed:",
      error instanceof Error ? error.message : "Unknown error",
    );
    process.exitCode = 1;
  })
  .finally(() => {
    void closeMongoConnection().catch(() => undefined);
  });
