import "server-only";

import { z } from "zod";
import { AIError } from "./errors";

const config = z.object({
  GEMINI_API_KEY: z.string().trim().min(1),
  GEMINI_MODEL: z.string().trim().regex(/^gemini-[a-z0-9][a-z0-9.-]*$/),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(120_000).default(30_000),
  AI_REQUESTS_PER_MINUTE: z.coerce.number().int().min(1).max(1_000).default(5),
  AI_REQUESTS_PER_DAY: z.coerce.number().int().min(1).max(10_000).default(30),
  AI_MAX_CONCURRENT: z.coerce.number().int().min(1).max(20).default(1),
});

export function getAIConfig() {
  const result = config.safeParse({
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
    AI_TIMEOUT_MS: process.env.AI_TIMEOUT_MS || undefined,
    AI_REQUESTS_PER_MINUTE: process.env.AI_REQUESTS_PER_MINUTE || undefined,
    AI_REQUESTS_PER_DAY: process.env.AI_REQUESTS_PER_DAY || undefined,
    AI_MAX_CONCURRENT: process.env.AI_MAX_CONCURRENT || undefined,
  });
  if (!result.success) throw new AIError("NOT_CONFIGURED");
  return result.data;
}

export type AIConfig = ReturnType<typeof getAIConfig>;
