import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { createClient } from "@/lib/supabase/server";
import { collaboratorName } from "@/lib/collaboration/identity";
import { BoardError } from "./errors";
import { hasBoardPermission, type BoardPermission, type BoardRole } from "./permissions";
import { boardIdSchema } from "./validation";

type Session = { client: SupabaseClient<Database>; accessToken?: string };

function accessDenied() {
  return new BoardError("NOT_FOUND", "Board not found");
}

const lookupFailed = () => new BoardError("DATABASE_ERROR", "Unable to verify board access");

async function resolveBoardAccess(boardId: string, session?: Session) {
  const client = session?.client ?? await createClient();
  const { data: { user }, error: authError } = await client.auth.getUser(session?.accessToken);
  if (authError || !user) throw new BoardError("UNAUTHENTICATED", "You must be signed in");

  const name = collaboratorName(user.email, user.user_metadata);
  const missing = { name, userId: user.id, board: null, role: null, accessVersion: null } as const;
  if (!boardIdSchema.safeParse(boardId).success) return missing;

  const { data: board, error: boardError } = await client.from("boards")
    .select("*").eq("id", boardId).maybeSingle();
  if (boardError) throw lookupFailed();
  if (!board) return missing;
  if (board.owner_id === user.id) {
    return { name, userId: user.id, board, role: "owner" as const, accessVersion: null };
  }

  const { data: member, error: memberError } = await client.from("board_members")
    .select("role, access_version").eq("board_id", boardId).eq("user_id", user.id).maybeSingle();
  if (memberError) throw lookupFailed();

  if (!member || (member.role !== "editor" && member.role !== "viewer")) return missing;
  return { name, userId: user.id, board, role: member.role as "editor" | "viewer", accessVersion: member.access_version };
}

export async function resolveBoardRole(boardId: string): Promise<{ userId: string; role: BoardRole | null }> {
  const { userId, role } = await resolveBoardAccess(boardId);
  return { userId, role };
}

export async function requireBoardAccess(boardId: string, permission: BoardPermission, session?: Session) {
  const access = await resolveBoardAccess(boardId, session);
  if (access.role === null || !hasBoardPermission(access.role, permission)) throw accessDenied();
  return access;
}

export async function requireBoardPermission(boardId: string, permission: BoardPermission) {
  const { userId, role } = await requireBoardAccess(boardId, permission);
  return { userId, role };
}
