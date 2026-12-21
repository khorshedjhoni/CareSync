import { MongoClient, type Db } from "mongodb";
import { env, isDatabaseConfigured } from "../config/env.js";

type MongoState = {
  client: MongoClient | undefined;
  connection: Promise<MongoClient> | undefined;
};

const globalForMongo = globalThis as typeof globalThis & {
  __caresyncMongo?: MongoState;
};

const state: MongoState = globalForMongo.__caresyncMongo ?? {
  client: undefined,
  connection: undefined,
};
globalForMongo.__caresyncMongo = state;

function requireMongoUri(): string {
  if (!env.mongoUri) {
    throw new Error("MongoDB is not configured.");
  }
  return env.mongoUri;
}

export async function getMongoClient(): Promise<MongoClient> {
  if (state.client) {
    return state.client;
  }

  if (!state.connection) {
    const client = new MongoClient(requireMongoUri(), {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 5_000,
    });

    state.connection = client
      .connect()
      .then(() => {
        state.client = client;
        return client;
      })
      .catch((error: unknown) => {
        state.connection = undefined;
        void client.close().catch(() => undefined);
        throw error;
      });
  }

  return state.connection;
}

export async function getDatabase(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(env.mongoDbName);
}

export async function checkDatabase(): Promise<void> {
  if (!isDatabaseConfigured()) {
    throw new Error("MongoDB is not configured.");
  }

  const database = await getDatabase();
  await database.command({ ping: 1 }, { timeoutMS: 3_000 });
}

export async function closeMongoConnection(): Promise<void> {
  const client = state.client;
  state.client = undefined;
  state.connection = undefined;
  if (client) {
    await client.close();
  }
}
