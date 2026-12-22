import { ObjectId, type Collection } from "mongodb";

import { getDatabase } from "../../db/mongo.js";
import type {
  ConditionDocument,
  DepartmentDocument,
  NewConditionDocument,
  NewDepartmentDocument,
} from "./taxonomy.types.js";

export const DEPARTMENTS_COLLECTION = "departments";
export const CONDITIONS_COLLECTION = "conditions";

async function departmentsCollection(): Promise<Collection<DepartmentDocument>> {
  const database = await getDatabase();
  return database.collection<DepartmentDocument>(DEPARTMENTS_COLLECTION);
}

async function conditionsCollection(): Promise<Collection<ConditionDocument>> {
  const database = await getDatabase();
  return database.collection<ConditionDocument>(CONDITIONS_COLLECTION);
}

export async function findDepartments(): Promise<DepartmentDocument[]> {
  const collection = await departmentsCollection();
  return collection.find({}).sort({ ordering: 1 }).toArray();
}

export async function findConditions(): Promise<ConditionDocument[]> {
  const collection = await conditionsCollection();
  return collection.find({}).sort({ ordering: 1 }).toArray();
}

export async function findDepartmentBySlug(
  slug: string,
): Promise<DepartmentDocument | null> {
  const collection = await departmentsCollection();
  return collection.findOne({ slug });
}

export async function findConditionBySlug(
  slug: string,
): Promise<ConditionDocument | null> {
  const collection = await conditionsCollection();
  return collection.findOne({ slug });
}

export async function insertDepartment(
  department: NewDepartmentDocument,
): Promise<DepartmentDocument> {
  const collection = await departmentsCollection();
  const document: DepartmentDocument = { _id: new ObjectId(), ...department };
  await collection.insertOne(document);
  return document;
}

export async function insertCondition(
  condition: NewConditionDocument,
): Promise<ConditionDocument> {
  const collection = await conditionsCollection();
  const document: ConditionDocument = { _id: new ObjectId(), ...condition };
  await collection.insertOne(document);
  return document;
}
