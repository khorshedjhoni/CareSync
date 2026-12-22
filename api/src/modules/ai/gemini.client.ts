import { env, isGeminiConfigured } from "../../config/env.js";
import { AppError } from "../../lib/http-error.js";

type GeminiContent = { role: "user" | "model"; parts: Array<{ text: string }> };

export type GeminiTriage = {
  reply: string;
  suggestedDepartment: string | null;
  urgency: "routine" | "soon" | "urgent";
};

const SYSTEM_INSTRUCTION = `You are CareSync AI Health Assistant, a cautious healthcare triage guide.
Rules:
- Provide general health information and initial triage guidance only.
- NEVER provide a medical diagnosis.
- NEVER prescribe medication or give dosage instructions.
- NEVER claim certainty.
- Encourage seeing a qualified healthcare professional for evaluation.
- If symptoms may be life-threatening or urgent, clearly advise seeking urgent/emergency care.
- Do not ask for unnecessary personal information. Do not request names, IDs, addresses, phone numbers, or full medical records.
- Suggest the most appropriate medical department when possible (e.g., Cardiology, Neurology, Pediatrics, Dermatology, Orthopedics, General Medicine).
- Keep replies concise, practical, and empathetic.
- You may recommend seeing a relevant specialist type, but do not invent specific doctor names or IDs.
Return JSON only.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    reply: { type: "STRING" },
    suggestedDepartment: { type: "STRING", nullable: true },
    urgency: { type: "STRING", enum: ["routine", "soon", "urgent"] },
  },
  required: ["reply", "suggestedDepartment", "urgency"],
};

function parseModelJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error("Model did not return valid JSON.");
  }
}

function validateTriage(value: unknown): GeminiTriage {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Model response was not an object.");
  }
  const record = value as Record<string, unknown>;
  if (typeof record.reply !== "string" || !record.reply.trim()) {
    throw new Error("Model reply was missing.");
  }
  const suggestedDepartment =
    record.suggestedDepartment === null || record.suggestedDepartment === undefined
      ? null
      : typeof record.suggestedDepartment === "string" && record.suggestedDepartment.trim()
        ? record.suggestedDepartment.trim().slice(0, 80)
        : null;
  const urgency =
    record.urgency === "routine" || record.urgency === "soon" || record.urgency === "urgent"
      ? record.urgency
      : "routine";
  return {
    reply: record.reply.trim().slice(0, 2000),
    suggestedDepartment,
    urgency,
  };
}

export async function generateGeminiTriage(input: {
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  departments: string[];
}): Promise<GeminiTriage> {
  if (!isGeminiConfigured()) {
    throw new AppError(503, "AI_NOT_CONFIGURED", "The AI assistant is not configured right now. Please try again later.");
  }

  const model = env.geminiModel;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.geminiApiKey!)}`;

  const contents: GeminiContent[] = input.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const departmentHint = input.departments.length
    ? `Active CareSync departments: ${input.departments.join(", ")}. If you suggest a department, prefer one of these exact names when appropriate.`
    : "No department list is available.";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: `${SYSTEM_INSTRUCTION}\n${departmentHint}` }] },
        contents,
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 500,
          responseMimeType: "application/json",
          responseJsonSchema: RESPONSE_SCHEMA,
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error("Gemini request failed:", response.status, body.slice(0, 300));
      throw new AppError(502, "AI_UPSTREAM_ERROR", "The AI assistant could not generate a response right now. Please try again.");
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    if (!text.trim()) {
      throw new AppError(502, "AI_EMPTY_RESPONSE", "The AI assistant returned an empty response. Please try again.");
    }
    try {
      return validateTriage(parseModelJson(text));
    } catch (error) {
      console.error("Gemini response validation failed:", error instanceof Error ? error.message : "unknown");
      throw new AppError(502, "AI_INVALID_RESPONSE", "The AI assistant returned an invalid response. Please try again.");
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new AppError(504, "AI_TIMEOUT", "The AI assistant took too long to respond. Please try again.");
    }
    console.error("Gemini request error:", error instanceof Error ? error.message : "unknown");
    throw new AppError(502, "AI_UPSTREAM_ERROR", "The AI assistant could not generate a response right now. Please try again.");
  } finally {
    clearTimeout(timeout);
  }
}
