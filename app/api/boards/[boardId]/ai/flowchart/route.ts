import { z } from "zod";

import { AIError, type AIErrorCode } from "@/lib/ai/errors";
import { generateFlowchart } from "@/lib/ai/flowchart";
import { promptInput } from "@/lib/ai/schemas";

const headers = { "Cache-Control": "private, no-store" };
const bodySchema = z.strictObject({ prompt: promptInput });
const statusByCode: Record<AIErrorCode, number> = {
  INVALID_INPUT: 400,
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

async function readBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let body = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return JSON.parse(body + decoder.decode());
    size += value.byteLength;
    if (size > 32 * 1024) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ boardId: string }> },
) {
  try {
    const body = bodySchema.safeParse(await readBody(request).catch(() => null));
    if (!body.success) throw new AIError("INVALID_INPUT");
    const { boardId } = await params;
    const graph = await generateFlowchart(boardId, body.data.prompt);
    return Response.json({ graph }, { headers });
  } catch (error) {
    const safe = error instanceof AIError ? error : new AIError("UNAVAILABLE");
    return Response.json({ error: { code: safe.code, message: safe.message } }, {
      status: statusByCode[safe.code],
      headers,
    });
  }
}
