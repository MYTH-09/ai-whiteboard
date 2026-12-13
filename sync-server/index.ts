import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { removeBoardThumbnails } from "../lib/board-thumbnails/storage";
import { ticketKey } from "../lib/canvas-sync/tickets";
import type { Database } from "../types/database";
import { createSyncServer } from "./server";

const environment = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  SUPABASE_SECRET_KEY: z.string().trim().min(1),
  SYNC_TICKET_SECRET: z.string().min(32),
  SYNC_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  SYNC_HOST: z.string().default("127.0.0.1"),
  SYNC_DATA_DIR: z.string().min(1).default(".sync-data"),
}).safeParse(process.env);

if (!environment.success) {
  const fields = environment.error.issues.map((issue) => issue.path.join("."));
  console.error(`[canvas-sync] Missing or invalid configuration in .env.local or the process environment: ${fields.join(", ")}.`);
  if (fields.includes("SUPABASE_SECRET_KEY")) {
    console.error("[canvas-sync] Set SUPABASE_SECRET_KEY to the development project's secret key from Supabase Dashboard → Project Settings → API Keys.");
  }
  if (fields.includes("SYNC_TICKET_SECRET")) {
    console.error("[canvas-sync] Generate SYNC_TICKET_SECRET with openssl rand -hex 32 and add it to .env.local.");
  }
  process.exit(1);
}
const config = environment.data;

const origins = (process.env.SYNC_ALLOWED_ORIGINS ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000")
  .split(",")
  .map((value) => value.trim());
const allowedOrigins = new Set(origins.map((origin) => {
  const url = new URL(origin);
  if (!["https:", "http:"].includes(url.protocol) || url.origin !== origin) {
    throw new Error("SYNC_ALLOWED_ORIGINS must contain exact HTTP(S) origins.");
  }
  return url.origin;
}));

const supabase = createClient<Database>(
  config.NEXT_PUBLIC_SUPABASE_URL,
  config.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const { server, stop } = createSyncServer({
  dataDirectory: config.SYNC_DATA_DIR,
  allowedOrigins,
  key: ticketKey(config.SYNC_TICKET_SECRET),
  boards: {
    async owner(boardId) {
      const { data, error } = await supabase.from("boards")
        .select("owner_id").eq("id", boardId)
        .abortSignal(AbortSignal.timeout(3_000)).maybeSingle();
      if (error) throw new Error("Board lookup failed.");
      return data?.owner_id ?? null;
    },
    async member(boardId, userId) {
      const { data, error } = await supabase.from("board_members")
        .select("role, access_version").eq("board_id", boardId).eq("user_id", userId)
        .abortSignal(AbortSignal.timeout(3_000)).maybeSingle();
      if (error) throw new Error("Board member lookup failed.");
      if (!data || (data.role !== "editor" && data.role !== "viewer")) return null;
      return { role: data.role, accessVersion: data.access_version };
    },
    async deleteOwned(boardId, owner) {
      const deadline = AbortSignal.timeout(6_000);
      const { data, error } = await supabase.from("boards")
        .delete().eq("id", boardId).eq("owner_id", owner).select("id")
        .abortSignal(AbortSignal.any([deadline, AbortSignal.timeout(3_000)])).maybeSingle();
      if (error) throw new Error("Board deletion failed.");
      if (data) {
        try {
          await removeBoardThumbnails(config.NEXT_PUBLIC_SUPABASE_URL, config.SUPABASE_SECRET_KEY, boardId, deadline);
        } catch {
          console.error(JSON.stringify({ service: "canvas-sync", event: "thumbnail_cleanup_failed", boardId }));
        }
      }
      return Boolean(data);
    },
  },
});

server.on("error", (error: NodeJS.ErrnoException) => {
  console.error(JSON.stringify({ service: "canvas-sync", event: "server_error", code: error.code }));
  process.exitCode = 1;
});
server.listen(config.SYNC_PORT, config.SYNC_HOST, () => {
  console.info(JSON.stringify({ service: "canvas-sync", event: "listening", port: config.SYNC_PORT }));
});

let shuttingDown = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    void stop().catch(() => {
      console.error(JSON.stringify({ service: "canvas-sync", event: "shutdown_failed" }));
      process.exitCode = 1;
    });
  });
}
