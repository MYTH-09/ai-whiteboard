import "server-only";

import { createClient as createAdminClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { requireBoardPermission } from "@/lib/boards/authorization";
import { invalidateSyncedMember } from "@/lib/canvas-sync/server";
import { BoardError } from "@/lib/boards/errors";
import { boardIdSchema } from "@/lib/boards/validation";
import { createClient } from "@/lib/supabase/server";
import { addMemberInput, removeMemberInput, updateMemberInput, type MemberEntry } from "./validation";

export class MemberError extends Error {}

function directory() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new MemberError("Member management is temporarily unavailable.");
  return createAdminClient<Database>(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const unavailable = () => new MemberError("Could not complete the membership change. Try again.");
const ownerProtected = () => new MemberError("The board owner's access cannot be changed.");

export async function listBoardMembers(boardId: string): Promise<MemberEntry[]> {
  const id = boardIdSchema.parse(boardId);
  const { userId } = await requireBoardPermission(id, "manageMembers");
  const admin = directory();
  const members: MemberEntry[] = [];
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await admin.rpc("list_board_member_emails", {
      p_board_id: id, p_requester_id: userId,
    }).order("user_id").range(offset, offset + pageSize - 1);
    if (error) throw new MemberError("Could not load the people with access. Try again.");
    for (const row of data) {
      if (row.role === "owner" || row.role === "editor" || row.role === "viewer") {
        members.push({ userId: row.user_id, email: row.email, role: row.role });
      }
    }
    if (data.length < pageSize) break;
  }
  if (!members.some(({ role }) => role === "owner")) throw new BoardError("NOT_FOUND", "Board not found");
  return members.sort((a, b) => Number(b.role === "owner") - Number(a.role === "owner") ||
    (a.email ?? "").localeCompare(b.email ?? ""));
}

export async function addBoardMember(input: unknown) {
  const { boardId, email, role } = addMemberInput.parse(input);
  const { userId } = await requireBoardPermission(boardId, "manageMembers");
  const { data, error } = await directory().rpc("lookup_board_member_email", {
    p_board_id: boardId, p_requester_id: userId, p_email: email,
  }).single();
  if (error) throw unavailable();
  if (data.status === "denied") throw new BoardError("NOT_FOUND", "Board not found");
  if (data.status === "limited") throw new MemberError("Too many email lookups. Try again later.");
  if (data.status !== "found" || !data.user_id) {
    throw new MemberError("No unique registered account matches this email.");
  }
  if (data.user_id === userId) throw ownerProtected();

  const client = await createClient();
  const { error: writeError } = await client.from("board_members").insert({
    board_id: boardId, user_id: data.user_id, role,
  });
  if (writeError?.code === "23505") throw new MemberError("This person already has access.");
  if (writeError?.code === "23503") throw new MemberError("The board or registered account is no longer available.");
  if (writeError) throw unavailable();
}

export async function updateBoardMember(input: unknown) {
  const { boardId, userId, role } = updateMemberInput.parse(input);
  const requester = await requireBoardPermission(boardId, "manageMembers");
  if (userId === requester.userId) throw ownerProtected();
  const client = await createClient();
  const { data, error } = await client.from("board_members").update({ role })
    .eq("board_id", boardId).eq("user_id", userId).select("user_id").maybeSingle();
  if (error) throw unavailable();
  if (!data) throw new MemberError("This person no longer has access.");
  await invalidateSyncedMember(boardId, requester.userId, userId);
}

export async function removeBoardMember(input: unknown) {
  const { boardId, userId } = removeMemberInput.parse(input);
  const requester = await requireBoardPermission(boardId, "manageMembers");
  if (userId === requester.userId) throw ownerProtected();
  const client = await createClient();
  const { data, error } = await client.from("board_members").delete()
    .eq("board_id", boardId).eq("user_id", userId).select("user_id").maybeSingle();
  if (error) throw unavailable();
  if (!data) throw new MemberError("This person no longer has access.");
  await invalidateSyncedMember(boardId, requester.userId, userId);
}
