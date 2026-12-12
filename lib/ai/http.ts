import "server-only";

import { z } from "zod";
import { AIError, type AIErrorCode } from "./errors";
import { promptInput } from "./schemas";

export class BodyTooLarge extends Error {}

export const aiResponseHeaders = { "Cache-Control": "private, no-store" };
export const promptBodySchema = z.strictObject({ prompt: promptInput });
const statusByCode: Record<AIErrorCode, number> = {
  INVALID_INPUT: 400,
  INVALID_BOARD_CONTENT: 400,
  EMPTY_BOARD_CONTENT: 400,
  BOARD_CONTENT_TOO_LARGE: 413,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  RATE_LIMITED: 429,
  PROVIDER_RATE_LIMITED: 429,
  NOT_CONFIGURED: 503,
  QUOTA_EXHAUSTED: 503,
  MODEL_UNAVAILABLE: 503,
  TIMEOUT: 504,
  INVALID_RESPONSE: 502,
  UNAVAILABLE: 503,
};

export async function readAIJson(request: Request, maxBytes = 32 * 1024): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return JSON.parse(body + decoder.decode());
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new BodyTooLarge();
    }
    body += decoder.decode(value, { stream: true });
  }
}

export function aiErrorResponse(error: unknown) {
  const safe = error instanceof AIError ? error : new AIError("UNAVAILABLE");
  return Response.json({ error: { code: safe.code, message: safe.message } }, {
    status: statusByCode[safe.code],
    headers: aiResponseHeaders,
  });
}
