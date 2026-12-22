import type { ObjectId } from "mongodb";

export type DepartmentDocument = {
  _id: ObjectId;
  name: string;
  slug: string;
  description: string;
  ordering: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type NewDepartmentDocument = Omit<DepartmentDocument, "_id">;

export type ConditionDocument = {
  _id: ObjectId;
  name: string;
  slug: string;
  description: string;
  departmentId: ObjectId | null;
  ordering: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type NewConditionDocument = Omit<ConditionDocument, "_id">;

export type PublicDepartment = {
  id: string;
  name: string;
  slug: string;
  description: string;
  ordering: number;
  active: boolean;
};

export type PublicCondition = {
  id: string;
  name: string;
  slug: string;
  description: string;
  departmentId: string | null;
  ordering: number;
  active: boolean;
};
