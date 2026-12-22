import { getDatabase } from "../../db/mongo.js";
import { buildExactCaseInsensitiveRegex } from "../../lib/case-insensitive-regex.js";
import { findActiveDepartments } from "../taxonomy/taxonomy.repository.js";
import { AI_DISCLAIMER, detectEmergency, emergencyResponse } from "./ai.safety.js";
import { generateGeminiTriage } from "./gemini.client.js";
import type { AiChatInput, ChatMessage } from "./ai.validation.js";

export type RecommendedDoctor = {
  id: string;
  name: string;
  specialty: string;
  city: string | null;
  clinicAffiliation: string | null;
};

export type AiChatResult = {
  reply: string;
  suggestedDepartment: string | null;
  recommendedDoctors: RecommendedDoctor[];
  emergency: boolean;
  disclaimer: string;
};

type DoctorCandidate = {
  _id: { toHexString(): string };
  name: string;
  doctorApplication?: {
    status?: string;
    details?: {
      professionalName?: string;
      specialtyOrDepartment?: string;
      city?: string | null;
      clinicAffiliation?: string | null;
    };
  };
};

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

async function findBookableDoctorsByDepartment(department: string | null): Promise<RecommendedDoctor[]> {
  if (!department) return [];

  const db = await getDatabase();
  const query: Record<string, unknown> = {
    role: "DOCTOR",
    accountStatus: "Active",
    "doctorApplication.status": "Approved",
    "doctorApplication.details.specialtyOrDepartment": buildExactCaseInsensitiveRegex(department),
  };

  const docs = (await db
    .collection("users")
    .find(query, {
      projection: {
        name: 1,
        "doctorApplication.status": 1,
        "doctorApplication.details.professionalName": 1,
        "doctorApplication.details.specialtyOrDepartment": 1,
        "doctorApplication.details.city": 1,
        "doctorApplication.details.clinicAffiliation": 1,
      },
    })
    .limit(3)
    .toArray()) as unknown as DoctorCandidate[];

  return docs.map((doc) => {
    const details = doc.doctorApplication?.details;
    return {
      id: doc._id.toHexString(),
      name: details?.professionalName?.trim() || doc.name,
      specialty: details?.specialtyOrDepartment?.trim() || department,
      city: details?.city ?? null,
      clinicAffiliation: details?.clinicAffiliation ?? null,
    };
  });
}

function matchDepartment(suggested: string | null, activeDepartments: string[]): string | null {
  if (!suggested) return null;
  const normalized = normalize(suggested);
  const exact = activeDepartments.find((d) => normalize(d) === normalized);
  if (exact) return exact;
  const partial = activeDepartments.find((d) => normalized.includes(normalize(d)) || normalize(d).includes(normalized));
  return partial ?? null;
}

export async function createAiChatReply(input: AiChatInput): Promise<AiChatResult> {
  const lastUser = [...input.messages].reverse().find((m: ChatMessage) => m.role === "user");
  const userText = lastUser?.content ?? "";

  if (detectEmergency(userText)) {
    const emergency = emergencyResponse();
    return {
      ...emergency,
      recommendedDoctors: [],
      disclaimer: AI_DISCLAIMER,
    };
  }

  const departments = (await findActiveDepartments()).map((d) => d.name);
  const triage = await generateGeminiTriage({ messages: input.messages, departments });
  const suggestedDepartment = matchDepartment(triage.suggestedDepartment, departments);

  const emergency = triage.urgency === "urgent" && detectEmergency(userText);
  const recommendedDoctors = await findBookableDoctorsByDepartment(suggestedDepartment);

  return {
    reply: triage.reply,
    suggestedDepartment,
    recommendedDoctors,
    emergency,
    disclaimer: AI_DISCLAIMER,
  };
}
