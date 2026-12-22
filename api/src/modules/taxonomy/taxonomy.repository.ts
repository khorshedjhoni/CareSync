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

export async function findActiveDepartments(): Promise<DepartmentDocument[]> {
  const collection = await departmentsCollection();
  return collection.find({ active: true }).sort({ ordering: 1 }).toArray();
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


export async function findDepartmentById(id: ObjectId): Promise<DepartmentDocument | null> {
  return (await departmentsCollection()).findOne({ _id: id });
}

export async function findConditionById(id: ObjectId): Promise<ConditionDocument | null> {
  return (await conditionsCollection()).findOne({ _id: id });
}

export async function updateDepartmentById(id: ObjectId, updates: Partial<Pick<DepartmentDocument, "name" | "slug" | "description" | "active" | "ordering">> & { updatedAt: Date }): Promise<DepartmentDocument | null> {
  return (await departmentsCollection()).findOneAndUpdate({ _id: id }, { $set: updates }, { returnDocument: "after" });
}

export async function updateConditionById(id: ObjectId, updates: Partial<Pick<ConditionDocument, "name" | "slug" | "description" | "active" | "ordering" | "departmentId">> & { updatedAt: Date }): Promise<ConditionDocument | null> {
  return (await conditionsCollection()).findOneAndUpdate({ _id: id }, { $set: updates }, { returnDocument: "after" });
}

export async function deleteDepartmentById(id: ObjectId): Promise<boolean> {
  const res = await (await departmentsCollection()).deleteOne({ _id: id });
  return res.deletedCount === 1;
}

export async function deleteConditionById(id: ObjectId): Promise<boolean> {
  const res = await (await conditionsCollection()).deleteOne({ _id: id });
  return res.deletedCount === 1;
}
