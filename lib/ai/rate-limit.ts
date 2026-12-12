import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { AIConfig } from "./config";
import { AIError } from "./errors";

export async function acquireAIRequest(userId: string, config: AIConfig, signal: AbortSignal) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new AIError("NOT_CONFIGURED");

  const service = createClient<Database>(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await service.rpc("acquire_ai_request", {
    p_user_id: userId,
    p_minute_limit: config.AI_REQUESTS_PER_MINUTE,
    p_day_limit: config.AI_REQUESTS_PER_DAY,
    p_concurrent_limit: config.AI_MAX_CONCURRENT,
    p_lease_ms: config.AI_TIMEOUT_MS + 15_000,
  }).abortSignal(AbortSignal.any([signal, AbortSignal.timeout(5_000)]));

  if (signal.aborted) throw new AIError("TIMEOUT");
  if (error) throw new AIError("UNAVAILABLE");
  if (!data) throw new AIError("RATE_LIMITED");

  return async () => {
    const { error: releaseError } = await service.rpc("release_ai_request", {
      p_user_id: userId,
      p_request_id: data,
    }).abortSignal(AbortSignal.timeout(3_000));
    if (releaseError) throw new AIError("UNAVAILABLE");
  };
}
