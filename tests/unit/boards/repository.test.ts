import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getUser: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  select: vi.fn(),
  update: vi.fn(),
  deleteSyncedBoard: vi.fn(),
  eq: vi.fn(),
  order: vi.fn(),
  single: vi.fn(),
  maybeSingle: vi.fn(),
}));

vi.mock("@/lib/canvas-sync/server", () => ({
  deleteSyncedBoard: mocks.deleteSyncedBoard,
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: mocks.createClient,
}));

import {
  createBoard,
  deleteBoard,
  getBoard,
  listBoards,
  renameBoard,
} from "@/lib/boards/repository";

const userId = "550e8400-e29b-41d4-a716-446655440000";

const boardId = "660e8400-e29b-41d4-a716-446655440000";

const board = {
  id: boardId,
  owner_id: userId,
  title: "My board",
  thumbnail_path: null,
  thumbnail_version: null,
  created_at: "2026-12-12T10:00:00Z",
  updated_at: "2026-12-12T10:00:00Z",
};

beforeEach(() => {
  vi.resetAllMocks();

  const queryBuilder = {
    insert: mocks.insert,
    select: mocks.select,
    update: mocks.update,
    eq: mocks.eq,
    order: mocks.order,
    single: mocks.single,
    maybeSingle: mocks.maybeSingle,
  };

  mocks.createClient.mockResolvedValue({
    auth: {
      getUser: mocks.getUser,
    },
    from: mocks.from,
  });

  mocks.getUser.mockResolvedValue({
    data: {
      user: {
        id: userId,
      },
    },
    error: null,
  });

  mocks.from.mockReturnValue(queryBuilder);
  mocks.insert.mockReturnValue(queryBuilder);
  mocks.select.mockReturnValue(queryBuilder);
  mocks.update.mockReturnValue(queryBuilder);
  mocks.eq.mockReturnValue(queryBuilder);

  mocks.single.mockResolvedValue({
    data: board,
    error: null,
  });

  mocks.maybeSingle.mockResolvedValue({
    data: board,
    error: null,
  });

  mocks.order.mockResolvedValue({
    data: [{ ...board, board_members: [] }],
    error: null,
  });
});

describe("createBoard", () => {
  it("creates a board for the authenticated user", async () => {
    const result = await createBoard("My board");

    expect(mocks.from).toHaveBeenCalledWith("boards");

    expect(mocks.insert).toHaveBeenCalledWith({
      owner_id: userId,
      title: "My board",
    });

    expect(result).toEqual(board);
  });

  it("rejects unauthenticated users", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: null,
    });

    await expect(createBoard("My board")).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });

    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("rejects invalid titles before querying", async () => {
    await expect(createBoard("   ")).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });

    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("handles database failures", async () => {
    mocks.single.mockResolvedValue({
      data: null,
      error: { code: "23514" },
    });

    await expect(createBoard("My board")).rejects.toMatchObject({
      code: "DATABASE_ERROR",
    });
  });
});

describe("listBoards", () => {
  it("classifies owned and shared boards and omits rows without a current role", async () => {
    const memberBoard = { ...board, id: userId, owner_id: boardId };
    mocks.order.mockResolvedValue({ data: [
      { ...board, board_members: [] },
      { ...memberBoard, board_members: [{ role: "editor" }] },
      { ...memberBoard, board_members: [] },
    ], error: null });
    const result = await listBoards();

    expect(mocks.eq).toHaveBeenCalledWith("board_members.user_id", userId);

    expect(mocks.order).toHaveBeenCalledWith("updated_at", {
      ascending: false,
    });

    expect(result).toEqual([{ ...board, role: "owner" }, { ...memberBoard, role: "editor" }]);
  });

  it("returns an empty array when no boards exist", async () => {
    mocks.order.mockResolvedValue({
      data: [],
      error: null,
    });

    expect(await listBoards()).toEqual([]);
  });
});

describe("getBoard", () => {
  it("retrieves a board and verified role using its ID", async () => {
    const result = await getBoard(boardId);

    expect(mocks.eq).toHaveBeenCalledWith("id", boardId);

    expect(result).toEqual({ board, userId, role: "owner", accessVersion: null, name: "Collaborator" });
  });

  it("rejects invalid board IDs", async () => {
    await expect(getBoard("invalid")).rejects.toMatchObject({
      code: "INVALID_INPUT",
    });

    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("handles nonexistent or inaccessible boards", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    await expect(getBoard(boardId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("renameBoard", () => {
  it("updates the board title", async () => {
    const updatedBoard = {
      ...board,
      title: "Updated board",
    };

    mocks.maybeSingle.mockResolvedValue({
      data: updatedBoard,
      error: null,
    });

    const result = await renameBoard(boardId, "Updated board");

    expect(mocks.update).toHaveBeenCalledWith({
      title: "Updated board",
    });

    expect(mocks.eq).toHaveBeenCalledWith("id", boardId);

    expect(mocks.eq).toHaveBeenCalledWith("owner_id", userId);

    expect(result).toEqual(updatedBoard);
  });

  it("handles inaccessible boards", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    await expect(
      renameBoard(boardId, "Updated board"),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("deleteBoard", () => {
  it("authorizes deletion before asking the sync server to coordinate it", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: board, error: null });
    mocks.deleteSyncedBoard.mockResolvedValue(true);

    await deleteBoard(boardId);

    expect(mocks.eq).toHaveBeenCalledWith("id", boardId);
    expect(mocks.deleteSyncedBoard).toHaveBeenCalledWith(boardId, userId);
  });

  it("handles nonexistent or inaccessible boards", async () => {
    mocks.maybeSingle.mockResolvedValue({
      data: null,
      error: null,
    });

    await expect(deleteBoard(boardId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(mocks.deleteSyncedBoard).not.toHaveBeenCalled();
  });
});
