import { Router } from "express";

import * as aiController from "./ai.controller.js";
import { limitAiChat, validateAiChatInput } from "./ai.validation.js";

export const aiRouter: Router = Router();

aiRouter.post("/chat", validateAiChatInput, limitAiChat, aiController.chat);
