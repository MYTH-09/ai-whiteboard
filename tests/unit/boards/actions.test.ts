import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createBoard: vi.fn(),
  renameBoard: vi.fn(),
  deleteBoard: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock("@/lib/boards/repository", () => ({
  createBoard: mocks.createBoard,
  renameBoard: mocks.renameBoard,
  deleteBoard: mocks.deleteBoard,
}));

import {
  createBoardAction,
  deleteBoardAction,
  renameBoardAction,
} from "@/app/(workspace)/dashboard/actions";
import { BoardError } from "@/lib/boards/errors";
import { initialBoardActionState } from "@/lib/boards/types";

const boardId = "550e8400-e29b-41d4-a716-446655440000";

function makeFormData(fields: Record<string, string>) {
  const formData = new FormData();

  for (const [key, value] of Object.entries(fields)) {
    formData.set(key, value);
  }

  return formData;
}

beforeEach(() => {
  vi.resetAllMocks();

  mocks.createBoard.mockResolvedValue({
    id: boardId,
    title: "My board",
  });

  mocks.renameBoard.mockResolvedValue({
    id: boardId,
    title: "Updated board",
  });

  mocks.deleteBoard.mockResolvedValue(undefined);
});

describe("createBoardAction", () => {
  it("creates a board and revalidates the dashboard", async () => {
    const result = await createBoardAction(
      initialBoardActionState,
      makeFormData({ title: "My board" }),
    );

    expect(mocks.createBoard).toHaveBeenCalledWith("My board");

    expect(result).toMatchObject({
      status: "success",
      boardId,
    });

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
  });

  it("rejects invalid titles without calling the repository", async () => {
    const result = await createBoardAction(
      initialBoardActionState,
      makeFormData({ title: " " }),
    );

    expect(result.status).toBe("error");
    expect(result.fieldErrors?.title).toBeDefined();
    expect(mocks.createBoard).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("handles an expired session", async () => {
    mocks.createBoard.mockRejectedValue(
      new BoardError("UNAUTHENTICATED", "You must be signed in"),
    );

    const result = await createBoardAction(
      initialBoardActionState,
      makeFormData({ title: "My board" }),
    );

    expect(result.status).toBe("error");
    expect(result.message).toContain("session has expired");
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("returns a safe error on database failure", async () => {
    mocks.createBoard.mockRejectedValue(
      new BoardError("DATABASE_ERROR", "Internal database details"),
    );

    const result = await createBoardAction(
      initialBoardActionState,
      makeFormData({ title: "My board" }),
    );

    expect(result.status).toBe("error");
    expect(result.message).not.toContain("Internal database details");
  });
});

describe("renameBoardAction", () => {
  it("renames a board and revalidates affected routes", async () => {
    const result = await renameBoardAction(
      initialBoardActionState,
      makeFormData({
        boardId,
        title: "Updated board",
      }),
    );

    expect(mocks.renameBoard).toHaveBeenCalledWith(boardId, "Updated board");

    expect(result.status).toBe("success");

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/boards/${boardId}`);
  });

  it("rejects invalid board IDs", async () => {
    const result = await renameBoardAction(
      initialBoardActionState,
      makeFormData({
        boardId: "invalid",
        title: "Updated board",
      }),
    );

    expect(result.status).toBe("error");
    expect(mocks.renameBoard).not.toHaveBeenCalled();
  });

  it("handles inaccessible boards", async () => {
    mocks.renameBoard.mockRejectedValue(
      new BoardError("NOT_FOUND", "Board not found"),
    );

    const result = await renameBoardAction(
      initialBoardActionState,
      makeFormData({
        boardId,
        title: "Updated board",
      }),
    );

    expect(result).toMatchObject({
      status: "error",
      message: "Board not found.",
    });
  });
});

describe("deleteBoardAction", () => {
  it("deletes a board and revalidates affected routes", async () => {
    const result = await deleteBoardAction(
      initialBoardActionState,
      makeFormData({ boardId }),
    );

    expect(mocks.deleteBoard).toHaveBeenCalledWith(boardId);
    expect(result.status).toBe("success");

    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dashboard");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(`/boards/${boardId}`);
  });

  it("rejects missing board IDs", async () => {
    const result = await deleteBoardAction(
      initialBoardActionState,
      makeFormData({}),
    );

    expect(result.status).toBe("error");
    expect(mocks.deleteBoard).not.toHaveBeenCalled();
  });

  it("handles deletion of inaccessible boards", async () => {
    mocks.deleteBoard.mockRejectedValue(
      new BoardError("NOT_FOUND", "Board not found"),
    );

    const result = await deleteBoardAction(
      initialBoardActionState,
      makeFormData({ boardId }),
    );

    expect(result.status).toBe("error");
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});

it("keeps unexpected repository details out of logs and user-visible errors", async () => {
  const logger = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    mocks.createBoard.mockRejectedValueOnce(new Error("private backend diagnostic"));
    const result = await createBoardAction(initialBoardActionState, makeFormData({ title: "Private board" }));
    expect(result).toEqual({ status: "error", message: "Something went wrong. Please try again." });
    expect(logger).toHaveBeenCalledExactlyOnceWith("[boards:unexpected] Board operation failed.");
  } finally {
    logger.mockRestore();
  }
});
