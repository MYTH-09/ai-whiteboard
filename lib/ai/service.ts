import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { BoardContentError, parseBoardContent } from "@/lib/board-content/schema";
import { BoardError } from "@/lib/boards/errors";
import { findOwnedBoard } from "@/lib/boards/owned-board";
import { boardIdSchema } from "@/lib/boards/validation";
import { getAIConfig } from "./config";
import { AIError } from "./errors";
import { requestStructured } from "./gemini";
import { acquireAIRequest } from "./rate-limit";
import { promptInput, type StructuredSchema } from "./schemas";

type Session = { client: SupabaseClient<Database>; accessToken?: string };

async function authorizeBoard(boardId: string, session?: Session) {
  try {
    if (!session) {
      const { getBoard } = await import("@/lib/boards/repository");
      return await getBoard(boardId);
    }
    const { data, error } = await session.client.auth.getUser(session.accessToken);
    if (error || !data.user) throw new AIError("UNAUTHENTICATED");
    return await findOwnedBoard(session.client, boardId, data.user.id);
  } catch (error) {
    if (error instanceof BoardError) {
      if (error.code === "UNAUTHENTICATED") throw new AIError("UNAUTHENTICATED");
      if (error.code === "NOT_FOUND") throw new AIError("FORBIDDEN");
    }
    throw error;
  }
}

export async function generateForBoard<T>(request: {
  boardId: string;
  operation: string;
  prompt: string;
  boardContent?: unknown;
  systemInstruction: string;
  schema: StructuredSchema<T>;
}, session?: Session) {
  const startedAt = Date.now();
  const requestId = crypto.randomUUID();
  const operation = /^[a-z][a-z0-9_]{0,39}$/.test(request.operation) ? request.operation : "structured";
  let outcome: string = "UNAVAILABLE";
  let model: string | undefined;
  let release: (() => Promise<void>) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const board = boardIdSchema.safeParse(request.boardId);
    if (!board.success) throw new AIError("FORBIDDEN");
    const authorized = await authorizeBoard(board.data, session);
    const prompt = promptInput.safeParse(request.prompt);
    if (!prompt.success) throw new AIError("INVALID_INPUT");
    const context = "boardContent" in request
      ? JSON.stringify(parseBoardContent(request.boardContent))
      : undefined;
    const config = getAIConfig();
    model = config.GEMINI_MODEL;
    const remaining = config.AI_TIMEOUT_MS - (Date.now() - startedAt);
    if (remaining <= 0) throw new AIError("TIMEOUT");
    const controller = new AbortController();
    timer = setTimeout(() => controller.abort(), remaining);
    release = await acquireAIRequest(authorized.owner_id, config, controller.signal);
    const result = await requestStructured(config, { ...request, prompt: prompt.data, context }, controller.signal);
    outcome = "success";
    return result;
  } catch (error) {
    const safe = error instanceof AIError ? error : new AIError(
      error instanceof BoardContentError ? error.code : "UNAVAILABLE",
    );
    outcome = safe.code;
    throw safe;
  } finally {
    clearTimeout(timer);
    // A timed-out HTTP request may still be running at Gemini. Let its lease expire.
    if (release && outcome !== "TIMEOUT") {
      await release().catch(() => console.warn(JSON.stringify({
        service: "ai", event: "lease_release_failed", requestId,
      })));
    }
    console.info(JSON.stringify({ service: "ai", requestId, operation, model, outcome, durationMs: Date.now() - startedAt }));
  }
}
