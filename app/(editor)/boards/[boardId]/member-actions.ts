"use server";

import { revalidatePath } from "next/cache";
import { BoardError } from "@/lib/boards/errors";
import {
  addBoardMember, listBoardMembers, MemberError, removeBoardMember, updateBoardMember,
} from "@/lib/board-members/repository";
import {
  addMemberInput, removeMemberInput, updateMemberInput, type MemberEntry,
} from "@/lib/board-members/validation";

type ActionResult<T> = { ok: true; data: T } | { ok: false; message: string };

function failure(error: unknown): ActionResult<never> {
  if (error instanceof BoardError) {
    if (error.code === "UNAUTHENTICATED") return { ok: false, message: "Sign in again to manage access." };
    if (error.code === "NOT_FOUND") return { ok: false, message: "You cannot manage access to this board." };
  }
  if (error instanceof MemberError) return { ok: false, message: error.message };
  return { ok: false, message: "Member management is temporarily unavailable. Try again." };
}

export async function listMembersAction(boardId: string): Promise<ActionResult<MemberEntry[]>> {
  try {
    return { ok: true, data: await listBoardMembers(boardId) };
  } catch (error) {
    return failure(error);
  }
}

async function mutate(boardId: string, operation: () => Promise<void>): Promise<ActionResult<null>> {
  try {
    await operation();
    revalidatePath(`/boards/${boardId}`);
    return { ok: true, data: null };
  } catch (error) {
    return failure(error);
  }
}

export async function addMemberAction(input: unknown): Promise<ActionResult<null>> {
  const parsed = addMemberInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Enter a valid email address and choose Editor or Viewer." };
  return mutate(parsed.data.boardId, () => addBoardMember(parsed.data));
}

export async function updateMemberAction(input: unknown): Promise<ActionResult<null>> {
  const parsed = updateMemberInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Choose a valid member and role." };
  return mutate(parsed.data.boardId, () => updateBoardMember(parsed.data));
}

export async function removeMemberAction(input: unknown): Promise<ActionResult<null>> {
  const parsed = removeMemberInput.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Choose a valid member." };
  return mutate(parsed.data.boardId, () => removeBoardMember(parsed.data));
}
