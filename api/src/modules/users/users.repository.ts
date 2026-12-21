import { ObjectId, type Collection } from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import type { NewUserDocument, UserDocument } from "./user.types.js";

export const USERS_COLLECTION = "users";

async function usersCollection(): Promise<Collection<UserDocument>> {
  const database = await getDatabase();
  return database.collection<UserDocument>(USERS_COLLECTION);
}

export async function findUserByEmail(
  email: string,
): Promise<UserDocument | null> {
  const collection = await usersCollection();
  return collection.findOne({ email });
}

export async function findUserById(
  id: ObjectId,
): Promise<UserDocument | null> {
  const collection = await usersCollection();
  return collection.findOne({ _id: id });
}

export async function insertUser(
  user: NewUserDocument,
): Promise<UserDocument> {
  const collection = await usersCollection();
  const document: UserDocument = { _id: new ObjectId(), ...user };
  await collection.insertOne(document);
  return document;
}
