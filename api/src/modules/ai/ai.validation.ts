import type { Request, RequestHandler } from "express";

// (no AppError import needed)
import { getClientIp } from "../../lib/request.js";
import { enforceRateLimits } from "../rate-limit/rate-limit.service.js";
import { ensurePlainObject, rejectUnknownFields, validationError } from "../users/user.validation.js";

export type ChatRole = "user" | "assistant";
export type ChatMessage = { role: ChatRole; content: string };

export type AiChatInput = { messages: ChatMessage[] };

const MAX_MESSAGES = 10;
const MAX_CONTENT_LENGTH = 500;

function parseMessage(value: unknown, index: number): ChatMessage {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw validationError(`messages[${index}] must be an object.`, "messages");
  }
  const input = value as Record<string, unknown>;
  rejectUnknownFields(input, ["role", "content"]);
  if (input.role !== "user" && input.role !== "assistant") {
    throw validationError("Each message role must be 'user' or 'assistant'.", `messages[${index}].role`);
  }
  if (typeof input.content !== "string") {
    throw validationError("Each message content must be a string.", `messages[${index}].content`);
  }
  const content = input.content.trim();
  if (!content) {
    throw validationError("Message content cannot be empty.", `messages[${index}].content`);
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    throw validationError(`Message content must be ${MAX_CONTENT_LENGTH} characters or fewer.`, `messages[${index}].content`);
  }
  return { role: input.role, content };
}

export function validateAiChatInput(req: Request, res: import("express").Response, next: import("express").NextFunction): void {
  try {
    const input = ensurePlainObject(req.body);
    rejectUnknownFields(input, ["messages"]);
    if (!Array.isArray(input.messages) || input.messages.length === 0) {
      throw validationError("messages must be a non-empty array.", "messages");
    }
    if (input.messages.length > MAX_MESSAGES) {
      throw validationError(`At most ${MAX_MESSAGES} messages are allowed.`, "messages");
    }
    const messages = input.messages.map((m, i) => parseMessage(m, i));
    const last = messages[messages.length - 1];
    if (!last || last.role !== "user") {
      throw validationError("The last message must be from the user.", "messages");
    }
    res.locals.aiChatInput = { messages } satisfies AiChatInput;
    next();
  } catch (error) {
    next(error);
  }
}

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export const limitAiChat: RequestHandler = async (req, _res, next) => {
  try {
    const ip = getClientIp(req);
    await enforceRateLimits([
      { action: "ai_chat", scope: "ip_minute", identity: ip, limit: 8, windowMs: MINUTE_MS },
      { action: "ai_chat", scope: "ip_hour", identity: ip, limit: 30, windowMs: HOUR_MS },
    ]);
    next();
  } catch (error) {
    next(error);
  }
};
