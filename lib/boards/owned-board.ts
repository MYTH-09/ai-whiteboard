import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { BoardError } from "./errors";

export async function findOwnedBoard(
  client: SupabaseClient<Database>,
  boardId: string,
  userId: string,
) {
  const { data, error } = await client.from("boards").select("*")
    .eq("id", boardId).eq("owner_id", userId).maybeSingle();
  if (error) throw new BoardError("DATABASE_ERROR", "Unable to retrieve board");
  if (!data) throw new BoardError("NOT_FOUND", "Board not found");
  return data;
}
