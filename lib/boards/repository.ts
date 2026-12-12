import "server-only";

import { createClient } from "@/lib/supabase/server";

import { BoardError } from "./errors";
import type { Board } from "./types";
import { boardIdSchema, boardTitleSchema } from "./validation";

async function getAuthenticatedClient() {
  const supabase = await createClient();

  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    throw new BoardError("UNAUTHENTICATED", "You must be signed in");
  }

  return {
    supabase,
    user: data.user,
  };
}

function validateBoardId(boardId: string): string {
  const result = boardIdSchema.safeParse(boardId);

  if (!result.success) {
    throw new BoardError("INVALID_INPUT", "Invalid board ID");
  }

  return result.data;
}

function validateTitle(title: string): string {
  const result = boardTitleSchema.safeParse(title);

  if (!result.success) {
    throw new BoardError("INVALID_INPUT", "Invalid board title");
  }

  return result.data;
}

// CREATE

export async function createBoard(title: string): Promise<Board> {
  const validTitle = validateTitle(title);

  const { supabase, user } = await getAuthenticatedClient();

  const { data, error } = await supabase
    .from("boards")
    .insert({
      owner_id: user.id,
      title: validTitle,
    })
    .select("*")
    .single();

  if (error || !data) {
    console.error("[boards:create]", error?.code);

    throw new BoardError("DATABASE_ERROR", "Unable to create board");
  }

  return data;
}

// READ ALL

export async function listBoards(): Promise<Board[]> {
  const { supabase, user } = await getAuthenticatedClient();

  const { data, error } = await supabase
    .from("boards")
    .select("*")
    .eq("owner_id", user.id)
    .order("updated_at", {
      ascending: false,
    });

  if (error) {
    console.error("[boards:list]", error.code);

    throw new BoardError("DATABASE_ERROR", "Unable to retrieve boards");
  }

  return data ?? [];
}

// READ ONE

export async function getBoard(boardId: string): Promise<Board> {
  const validId = validateBoardId(boardId);

  const { supabase, user } = await getAuthenticatedClient();

  const { data, error } = await supabase
    .from("boards")
    .select("*")
    .eq("id", validId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("[boards:get]", error.code);

    throw new BoardError("DATABASE_ERROR", "Unable to retrieve board");
  }

  if (!data) {
    throw new BoardError("NOT_FOUND", "Board not found");
  }

  return data;
}

// UPDATE

export async function renameBoard(
  boardId: string,
  title: string,
): Promise<Board> {
  const validId = validateBoardId(boardId);
  const validTitle = validateTitle(title);

  const { supabase, user } = await getAuthenticatedClient();

  const { data, error } = await supabase
    .from("boards")
    .update({
      title: validTitle,
    })
    .eq("id", validId)
    .eq("owner_id", user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    console.error("[boards:rename]", error.code);

    throw new BoardError("DATABASE_ERROR", "Unable to rename board");
  }

  if (!data) {
    throw new BoardError("NOT_FOUND", "Board not found");
  }

  return data;
}

// DELETE

export async function deleteBoard(boardId: string): Promise<void> {
  const validId = validateBoardId(boardId);

  const { supabase, user } = await getAuthenticatedClient();

  const { data, error } = await supabase
    .from("boards")
    .delete()
    .eq("id", validId)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error("[boards:delete]", error.code);

    throw new BoardError("DATABASE_ERROR", "Unable to delete board");
  }

  if (!data) {
    throw new BoardError("NOT_FOUND", "Board not found");
  }
}
