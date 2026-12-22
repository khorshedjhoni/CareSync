import type { Request, Response } from "express";
import { createAiChatReply } from "./ai.service.js";
import type { AiChatInput } from "./ai.validation.js";

export async function chat(_req: Request, res: Response): Promise<void> {
  const input = res.locals.aiChatInput as AiChatInput;
  const result = await createAiChatReply(input);
  res.status(200).json(result);
}
