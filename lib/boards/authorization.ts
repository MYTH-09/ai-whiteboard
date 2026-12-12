import "server-only";

import { createClient } from "@/lib/supabase/server";
import { BoardError } from "./errors";
import { hasBoardPermission, type BoardPermission, type BoardRole } from "./permissions";
import { boardIdSchema } from "./validation";

function accessDenied() {
  return new BoardError("NOT_FOUND", "Board not found");
}

const lookupFailed = () => new BoardError("DATABASE_ERROR", "Unable to verify board access");

export async function resolveBoardRole(boardId: string): Promise<{ userId: string; role: BoardRole | null }> {
  const client = await createClient();
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user) throw new BoardError("UNAUTHENTICATED", "You must be signed in");

  if (!boardIdSchema.safeParse(boardId).success) return { userId: user.id, role: null };

  const { data: board, error: boardError } = await client.from("boards")
    .select("owner_id").eq("id", boardId).maybeSingle();
  if (boardError) throw lookupFailed();
  if (!board) return { userId: user.id, role: null };
  if (board.owner_id === user.id) return { userId: user.id, role: "owner" };

  const { data: member, error: memberError } = await client.from("board_members")
    .select("role").eq("board_id", boardId).eq("user_id", user.id).maybeSingle();
  if (memberError) throw lookupFailed();

  const role = member?.role;
  return { userId: user.id, role: role === "editor" || role === "viewer" ? role : null };
}

export async function requireBoardPermission(boardId: string, permission: BoardPermission) {
  const { userId, role } = await resolveBoardRole(boardId);
  if (role === null || !hasBoardPermission(role, permission)) throw accessDenied();
  return { userId, role };
}
