"use server";

import { revalidatePath } from "next/cache";

import { BoardError } from "@/lib/boards/errors";
import {
  createBoard,
  deleteBoard,
  renameBoard,
} from "@/lib/boards/repository";
import type { BoardActionState } from "@/lib/boards/types";
import {
  createBoardSchema,
  deleteBoardSchema,
  renameBoardSchema,
} from "@/lib/boards/validation";

function handleBoardError(error: unknown): BoardActionState {
  if (error instanceof BoardError) {
    switch (error.code) {
      case "UNAUTHENTICATED":
        return {
          status: "error",
          message: "Your session has expired. Please sign in again.",
        };

      case "NOT_FOUND":
        return {
          status: "error",
          message: "Board not found.",
        };

      case "INVALID_INPUT":
        return {
          status: "error",
          message: "Invalid board information.",
        };

      case "DATABASE_ERROR":
        return {
          status: "error",
          message: "Unable to complete the operation. Please try again.",
        };
    }
  }

  console.error("[boards:unexpected] Board operation failed.");

  return {
    status: "error",
    message: "Something went wrong. Please try again.",
  };
}

// CREATE BOARD ACTION

export async function createBoardAction(
  _previousState: BoardActionState,
  formData: FormData,
): Promise<BoardActionState> {
  const result = createBoardSchema.safeParse({
    title: formData.get("title"),
  });

  if (!result.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: result.error.flatten().fieldErrors,
    };
  }

  let board;

  try {
    board = await createBoard(result.data.title);
  } catch (error) {
    return handleBoardError(error);
  }

  revalidatePath("/dashboard");

  return {
    status: "success",
    message: "Board created successfully.",
    boardId: board.id,
  };
}

// RENAME BOARD ACTION

export async function renameBoardAction(
  _previousState: BoardActionState,
  formData: FormData,
): Promise<BoardActionState> {
  const result = renameBoardSchema.safeParse({
    boardId: formData.get("boardId"),
    title: formData.get("title"),
  });

  if (!result.success) {
    return {
      status: "error",
      message: "Please correct the highlighted fields.",
      fieldErrors: result.error.flatten().fieldErrors,
    };
  }

  try {
    await renameBoard(result.data.boardId, result.data.title);
  } catch (error) {
    return handleBoardError(error);
  }

  revalidatePath("/dashboard");
  revalidatePath(`/boards/${result.data.boardId}`);

  return {
    status: "success",
    message: "Board renamed successfully.",
    boardId: result.data.boardId,
  };
}

// DELETE BOARD ACTION

export async function deleteBoardAction(
  _previousState: BoardActionState,
  formData: FormData,
): Promise<BoardActionState> {
  const result = deleteBoardSchema.safeParse({
    boardId: formData.get("boardId"),
  });

  if (!result.success) {
    return {
      status: "error",
      message: "Invalid board information.",
      fieldErrors: result.error.flatten().fieldErrors,
    };
  }

  try {
    await deleteBoard(result.data.boardId);
  } catch (error) {
    return handleBoardError(error);
  }

  revalidatePath("/dashboard");
  revalidatePath(`/boards/${result.data.boardId}`);

  return {
    status: "success",
    message: "Board deleted successfully.",
  };
}
