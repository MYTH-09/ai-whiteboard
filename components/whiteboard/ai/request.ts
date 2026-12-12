import { z } from "zod";
import { AIError, isAIErrorCode } from "@/lib/ai/errors";
import { summarySchema } from "@/lib/ai/summary-schema";
import { brainstormSchema } from "@/lib/brainstorm/schema";
import { layoutFlowchart, type PositionedFlowchart } from "@/lib/flowchart/layout";
import { flowchartSchema } from "@/lib/flowchart/schema";

export type Mode = "flowchart" | "brainstorm" | "summary";
export type AssistantResult =
  | { mode: "flowchart"; value: PositionedFlowchart }
  | { mode: "brainstorm"; value: z.infer<typeof brainstormSchema> }
  | { mode: "summary"; value: z.infer<typeof summarySchema> };

const flowchartResponse = z.strictObject({ graph: flowchartSchema });
const brainstormResponse = z.strictObject({ brainstorm: brainstormSchema });
const summaryResponse = z.strictObject({ summary: summarySchema });
const errorResponse = z.object({ error: z.object({ code: z.string() }) });

export async function requestAssistant(
  boardId: string,
  mode: Mode,
  body: object,
  signal: AbortSignal,
): Promise<AssistantResult> {
  const path = mode === "summary" ? "summarize" : mode;
  const response = await fetch(`/api/boards/${encodeURIComponent(boardId)}/ai/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal,
  });
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const result = errorResponse.safeParse(json);
    if (result.success && isAIErrorCode(result.data.error.code)) throw new AIError(result.data.error.code);
    if (response.status === 401) throw new AIError("UNAUTHENTICATED");
    if (response.status === 403) throw new AIError("FORBIDDEN");
    if (response.status === 429) throw new AIError("RATE_LIMITED");
    if (response.status === 504) throw new AIError("TIMEOUT");
    throw new AIError("UNAVAILABLE");
  }
  switch (mode) {
    case "flowchart": {
      const result = flowchartResponse.safeParse(json);
      if (result.success) return { mode, value: layoutFlowchart(result.data.graph) };
      break;
    }
    case "brainstorm": {
      const result = brainstormResponse.safeParse(json);
      if (result.success) return { mode, value: result.data.brainstorm };
      break;
    }
    case "summary": {
      const result = summaryResponse.safeParse(json);
      if (result.success) return { mode, value: result.data.summary };
      break;
    }
  }
  throw new AIError("INVALID_RESPONSE");
}
