import { createClient } from "@supabase/supabase-js";
import { AIError } from "../lib/ai/errors";
import { structuredOutputExample } from "../lib/ai/prompts";
import { exampleSchema } from "../lib/ai/schemas";
import { generateForBoard } from "../lib/ai/service";
import type { Database } from "../types/database";

async function smoke() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = process.env.AI_SMOKE_ACCESS_TOKEN;
  const boardId = process.env.AI_SMOKE_BOARD_ID;
  if (!url || !key || !token || !boardId) {
    console.error("Configure the Supabase URL/key, AI_SMOKE_ACCESS_TOKEN and AI_SMOKE_BOARD_ID.");
    process.exitCode = 1;
    return;
  }
  const client = createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  await generateForBoard({
    boardId,
    operation: "structured_output_smoke",
    schema: exampleSchema,
    ...structuredOutputExample,
  }, { client, accessToken: token });
  console.info("Gemini structured output passed validation.");
}

void smoke().catch((error: unknown) => {
  console.error(error instanceof AIError ? `${error.code}: ${error.message}` : "AI smoke test failed.");
  process.exitCode = 1;
});
