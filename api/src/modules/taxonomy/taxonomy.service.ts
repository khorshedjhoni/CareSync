import type {
  ConditionDocument,
  DepartmentDocument,
  NewConditionDocument,
  NewDepartmentDocument,
  PublicCondition,
  PublicDepartment,
} from "./taxonomy.types.js";
import {
  findActiveDepartments,
  findConditionBySlug,
  findDepartmentBySlug,
  findConditions,
  insertCondition,
  insertDepartment,
} from "./taxonomy.repository.js";

type DepartmentSeedDefinition = {
  name: string;
  slug: string;
  description: string;
  ordering: number;
};

type ConditionSeedDefinition = {
  name: string;
  slug: string;
  description: string;
  departmentSlug: string;
  ordering: number;
};

const DEFAULT_DEPARTMENTS: readonly DepartmentSeedDefinition[] = [
  {
    name: "Cardiology",
    slug: "cardiology",
    description: "Heart and circulatory care.",
    ordering: 1,
  },
  {
    name: "Neurology",
    slug: "neurology",
    description: "Brain and nervous system care.",
    ordering: 2,
  },
  {
    name: "Pediatrics",
    slug: "pediatrics",
    description: "Child and adolescent care.",
    ordering: 3,
  },
  {
    name: "Dermatology",
    slug: "dermatology",
    description: "Skin, hair, and nail conditions.",
    ordering: 4,
  },
  {
    name: "Orthopedics",
    slug: "orthopedics",
    description: "Bones, joints, muscles, and spine.",
    ordering: 5,
  },
  {
    name: "General Medicine",
    slug: "general-medicine",
    description: "Everyday adult medical care.",
    ordering: 6,
  },
];

const DEFAULT_CONDITIONS: readonly ConditionSeedDefinition[] = [
  {
    name: "Hypertension",
    slug: "hypertension",
    description: "High blood pressure.",
    departmentSlug: "cardiology",
    ordering: 1,
  },
  {
    name: "Arrhythmia",
    slug: "arrhythmia",
    description: "Irregular heart rhythms.",
    departmentSlug: "cardiology",
    ordering: 2,
  },
  {
    name: "Migraine",
    slug: "migraine",
    description: "Recurrent moderate to severe headaches.",
    departmentSlug: "neurology",
    ordering: 3,
  },
  {
    name: "Epilepsy",
    slug: "epilepsy",
    description: "A condition of recurrent seizures.",
    departmentSlug: "neurology",
    ordering: 4,
  },
  {
    name: "Asthma",
    slug: "asthma",
    description: "Chronic airway inflammation.",
    departmentSlug: "pediatrics",
    ordering: 5,
  },
  {
    name: "Eczema",
    slug: "eczema",
    description: "A chronic skin condition.",
    departmentSlug: "dermatology",
    ordering: 6,
  },
  {
    name: "Acne",
    slug: "acne",
    description: "A common skin condition.",
    departmentSlug: "dermatology",
    ordering: 7,
  },
  {
    name: "Fracture",
    slug: "fracture",
    description: "A broken bone.",
    departmentSlug: "orthopedics",
    ordering: 8,
  },
  {
    name: "Arthritis",
    slug: "arthritis",
    description: "Joint inflammation and degeneration.",
    departmentSlug: "orthopedics",
    ordering: 9,
  },
  {
    name: "Diabetes",
    slug: "diabetes",
    description: "A chronic blood sugar condition.",
    departmentSlug: "general-medicine",
    ordering: 10,
  },
  {
    name: "Anemia",
    slug: "anemia",
    description: "A reduced red blood cell count.",
    departmentSlug: "general-medicine",
    ordering: 11,
  },
  {
    name: "Sore throat",
    slug: "sore-throat",
    description: "Painful throat.",
    departmentSlug: "general-medicine",
    ordering: 12,
  },
];

export async function listDepartments(): Promise<PublicDepartment[]> {
  const departments = await findActiveDepartments();
  return departments.map(toPublicDepartment);
}

export async function listConditions(): Promise<PublicCondition[]> {
  const conditions = await findConditions();
  return conditions.filter((condition) => condition.active).map(toPublicCondition);
}

export async function seedDefaultTaxonomy(): Promise<{
  departments: number;
  conditions: number;
}> {
  const now = new Date();
  let departments = 0;
  let conditions = 0;

  for (const definition of DEFAULT_DEPARTMENTS) {
    const existing = await findDepartmentBySlug(definition.slug);
    if (existing) {
      continue;
    }

    const department: NewDepartmentDocument = {
      name: definition.name,
      slug: definition.slug,
      description: definition.description,
      ordering: definition.ordering,
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    await insertDepartment(department);
    departments += 1;
  }

  for (const definition of DEFAULT_CONDITIONS) {
    const department = await findDepartmentBySlug(definition.departmentSlug);
    if (!department) {
      continue;
    }

    const existing = await findConditionBySlug(definition.slug);
    if (existing) {
      continue;
    }

    const condition: NewConditionDocument = {
      name: definition.name,
      slug: definition.slug,
      description: definition.description,
      departmentId: department._id,
      ordering: definition.ordering,
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    await insertCondition(condition);
    conditions += 1;
  }

  return { departments, conditions };
}

function toPublicDepartment(department: DepartmentDocument): PublicDepartment {
  return {
    id: department._id.toHexString(),
    name: department.name,
    slug: department.slug,
    description: department.description,
    ordering: department.ordering,
    active: department.active,
  };
}

function toPublicCondition(condition: ConditionDocument): PublicCondition {
  return {
    id: condition._id.toHexString(),
    name: condition.name,
    slug: condition.slug,
    description: condition.description,
    departmentId:
      condition.departmentId !== null
        ? condition.departmentId.toHexString()
        : null,
    ordering: condition.ordering,
    active: condition.active,
  };
}
