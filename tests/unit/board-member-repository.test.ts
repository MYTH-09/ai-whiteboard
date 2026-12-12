import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { BoardError } from "@/lib/boards/errors";
import { addBoardMember, listBoardMembers, removeBoardMember, updateBoardMember } from "@/lib/board-members/repository";
import { addMemberAction, updateMemberAction } from "@/app/(editor)/boards/[boardId]/member-actions";

const mocks = vi.hoisted(() => ({
  require: vi.fn(), admin: vi.fn(), rpc: vi.fn(), client: vi.fn(), revalidate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/canvas-sync/server", () => ({ invalidateSyncedMember: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.admin }));
vi.mock("@/lib/boards/authorization", () => ({ requireBoardPermission: mocks.require }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

const boardId = "550e8400-e29b-41d4-a716-446655440000";
const owner = "550e8400-e29b-41d4-a716-446655440001";
const userId = "550e8400-e29b-41d4-a716-446655440002";
const add = { boardId, email: " NEW@example.test ", role: "editor" };
const update = { boardId, userId, role: "viewer" };
const lookup = (status: string, id: string | null = null) =>
  mocks.rpc.mockReturnValue({ single: async () => ({ data: { status, user_id: id }, error: null }) });

afterEach(() => vi.unstubAllEnvs());

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:3140");
  vi.stubEnv("SUPABASE_SECRET_KEY", "unit-test-only");
  mocks.require.mockResolvedValue({ userId: owner, role: "owner" });
  mocks.admin.mockReturnValue({ rpc: mocks.rpc });
});

it.each(["editor", "viewer", "outsider", "anonymous"])("denies every operation for %s before using either client", async (role) => {
  mocks.require.mockRejectedValue(new BoardError(role === "anonymous" ? "UNAUTHENTICATED" : "NOT_FOUND", "Denied"));
  for (const operation of [() => listBoardMembers(boardId), () => addBoardMember(add),
    () => updateBoardMember(update), () => removeBoardMember(update)]) {
    await expect(operation()).rejects.toThrow("Denied");
  }
  expect(mocks.require).toHaveBeenCalledWith(boardId, "manageMembers");
  expect(mocks.admin).not.toHaveBeenCalled();
  expect(mocks.client).not.toHaveBeenCalled();
});

it("uses a normalized exact lookup and performs mutations with the session client", async () => {
  lookup("found", userId);
  const insert = vi.fn().mockResolvedValue({ error: null });
  const from = vi.fn().mockReturnValue({ insert });
  mocks.client.mockResolvedValue({ from });
  expect(await addMemberAction(add)).toMatchObject({ ok: true });
  expect(mocks.rpc).toHaveBeenCalledWith("lookup_board_member_email", {
    p_board_id: boardId, p_requester_id: owner, p_email: "new@example.test",
  });
  expect(from).toHaveBeenCalledWith("board_members");
  expect(insert).toHaveBeenCalledWith({ board_id: boardId, user_id: userId, role: "editor" });
  expect(mocks.revalidate).toHaveBeenCalledWith(`/boards/${boardId}`);
});

it("rejects malformed IDs, email and roles before authorization or lookup", async () => {
  for (const input of [{ ...add, email: "bad" }, { ...add, role: "owner" }, { ...add, boardId: "bad" }]) {
    expect(await addMemberAction(input)).toMatchObject({ ok: false });
  }
  expect(await updateMemberAction({ ...update, userId: "bad" })).toMatchObject({ ok: false });
  expect(mocks.require).not.toHaveBeenCalled();
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it("handles unregistered users, exhausted lookup allowance and owner operations", async () => {
  lookup("missing");
  await expect(addBoardMember(add)).rejects.toThrow("No unique registered account");
  lookup("limited");
  await expect(addBoardMember(add)).rejects.toThrow("Too many email lookups");
  lookup("found", owner);
  await expect(addBoardMember(add)).rejects.toThrow("owner's access cannot be changed");
  await expect(updateBoardMember({ ...update, userId: owner })).rejects.toThrow("owner's access cannot be changed");
  await expect(removeBoardMember({ ...update, userId: owner })).rejects.toThrow("owner's access cannot be changed");
  expect(mocks.client).not.toHaveBeenCalled();
});

it("maps unique-constraint conflicts to a duplicate message", async () => {
  lookup("found", userId);
  mocks.client.mockResolvedValue({ from: () => ({ insert: async () => ({ error: { code: "23505" } }) }) });
  expect(await addMemberAction(add)).toEqual({ ok: false, message: "This person already has access." });
  expect(mocks.revalidate).not.toHaveBeenCalled();
});

it("lists only the RPC's authorized roster and sorts owner first", async () => {
  const range = vi.fn().mockResolvedValue({ error: null, data: [
    { user_id: userId, email: "member@example.test", role: "viewer" },
    { user_id: owner, email: "owner@example.test", role: "owner" },
  ] });
  mocks.rpc.mockReturnValue({ order: () => ({ range }) });
  expect(await listBoardMembers(boardId)).toEqual([
    { userId: owner, email: "owner@example.test", role: "owner" },
    { userId, email: "member@example.test", role: "viewer" },
  ]);
  expect(mocks.rpc).toHaveBeenCalledWith("list_board_member_emails", { p_board_id: boardId, p_requester_id: owner });
});

it("scopes role updates and removal to both IDs and handles disappeared rows", async () => {
  const maybeSingle = vi.fn().mockResolvedValueOnce({ data: { user_id: userId } })
    .mockResolvedValueOnce({ data: { user_id: userId } }).mockResolvedValueOnce({ data: null });
  const query = { eq: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), maybeSingle };
  const write = { update: vi.fn().mockReturnValue(query), delete: vi.fn().mockReturnValue(query) };
  mocks.client.mockResolvedValue({ from: () => write });
  await updateBoardMember(update);
  await removeBoardMember(update);
  expect(write.update).toHaveBeenCalledWith({ role: "viewer" });
  expect(write.delete).toHaveBeenCalled();
  expect(query.eq.mock.calls).toEqual([
    ["board_id", boardId], ["user_id", userId], ["board_id", boardId], ["user_id", userId],
  ]);
  await expect(removeBoardMember(update)).rejects.toThrow("no longer has access");
});
