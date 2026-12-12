import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveBoardRole, requireBoardPermission } from "@/lib/boards/authorization";
import { hasBoardPermission, type BoardPermission, type BoardRole } from "@/lib/boards/permissions";
import { POST as issueTicket } from "@/app/api/boards/[boardId]/sync-ticket/route";
import { verifyBoardTicket, connectAudience, ticketKey } from "@/lib/canvas-sync/tickets";
import { POST as summarize } from "@/app/api/boards/[boardId]/ai/summarize/route";
import { GET as getThumbnail, DELETE as clearThumbnail } from "@/app/api/boards/[boardId]/thumbnail/route";
import { POST as generateFlowchart } from "@/app/api/boards/[boardId]/ai/flowchart/route";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  provider: vi.fn(),
  rateLimit: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/ai/gemini", () => ({ requestStructured: mocks.provider }));
vi.mock("@/lib/ai/rate-limit", () => ({ acquireAIRequest: mocks.rateLimit }));

const boardId = "550e8400-e29b-41d4-a716-446655440000";
const ownerId = "550e8400-e29b-41d4-a716-446655440001";
const memberId = "550e8400-e29b-41d4-a716-446655440002";

function session(role: BoardRole | null, options: { signedOut?: boolean; boardQueryFails?: boolean } = {}) {
  const userId = role === "owner" ? ownerId : memberId;
  const from = vi.fn((table: string) => {
    const filters = new Map<string, string>();
    return {
      select() { return this; },
      eq(key: string, value: string) { filters.set(key, value); return this; },
      maybeSingle() {
        if (table === "boards") {
          expect(filters.get("id")).toBe(boardId);
          if (options.boardQueryFails) return { data: null, error: { message: "Internal database details" } };
          const visible = role && (!filters.has("owner_id") || filters.get("owner_id") === ownerId);
          return { data: visible ? { owner_id: ownerId, id: boardId } : null, error: null };
        }
        expect(table).toBe("board_members");
        expect(filters.get("board_id")).toBe(boardId);
        expect(filters.get("user_id")).toBe(userId);
        return { data: { role, access_version: boardId }, error: null };
      },
    };
  });
  mocks.createClient.mockResolvedValue({
    from,
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: options.signedOut ? null : { id: userId } } }) },
  });
  return from;
}

beforeEach(() => vi.clearAllMocks());

describe("board roles", () => {
  it.each(["owner", "editor", "viewer", null] as const)("resolves %s from verified identity and current rows", async (role) => {
    const from = session(role);
    expect(await resolveBoardRole(boardId)).toEqual({ userId: role === "owner" ? ownerId : memberId, role });
    if (role === "owner" || role === null) expect(from).not.toHaveBeenCalledWith("board_members");
  });

  it.each([
    ["owner", [true, true, true, true, true, true, true]],
    ["editor", [true, true, true, true, false, false, false]],
    ["viewer", [true, false, false, true, false, false, false]],
    [null, [false, false, false, false, false, false, false]],
  ] as const)("checks every permission for %s", (role, expected) => {
    const permissions: BoardPermission[] = ["read", "editCanvas", "generateAI", "summarize", "rename", "delete", "manageMembers"];
    expect(permissions.map((permission) => hasBoardPermission(role, permission))).toEqual(expected);
  });

  it("rejects signed-out and unavailable lookups with sanitized errors", async () => {
    const from = session(null, { signedOut: true });
    await expect(resolveBoardRole(boardId)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    expect(from).not.toHaveBeenCalled();
    session("owner", { boardQueryFails: true });
    await expect(resolveBoardRole(boardId)).rejects.toMatchObject({
      code: "DATABASE_ERROR", message: "Unable to verify board access",
    });
  });

  it("does not reuse stale roles and conceals inaccessible boards", async () => {
    session("editor");
    await expect(requireBoardPermission(boardId, "editCanvas")).resolves.toEqual({ userId: memberId, role: "editor" });
    session("viewer");
    await expect(requireBoardPermission(boardId, "summarize")).resolves.toEqual({ userId: memberId, role: "viewer" });
    await expect(requireBoardPermission(boardId, "editCanvas")).rejects.toMatchObject({
      code: "NOT_FOUND", message: "Board not found",
    });
    session(null);
    await expect(requireBoardPermission(boardId, "read")).rejects.toMatchObject({
      code: "NOT_FOUND", message: "Board not found",
    });
  });
});

afterEach(() => vi.unstubAllEnvs());

it.each(["owner", "editor", "viewer", null] as const)("enforces cross-layer permissions and requester quotas for %s", async (role) => {
  session(role);
  const key = "test-key-for-member-sync-authorization";
  vi.stubEnv("SYNC_TICKET_SECRET", key);
  vi.stubEnv("GEMINI_API_KEY", "fixture-key");
  vi.stubEnv("GEMINI_MODEL", "gemini-fixture");
  mocks.rateLimit.mockResolvedValue(vi.fn().mockResolvedValue(undefined));
  mocks.provider.mockResolvedValue({ result: "fixture" });
  const context = { params: Promise.resolve({ boardId }) };
  const url = "http://localhost/api/boards/test";
  const request = (body: unknown) => new Request(url, { method: "POST", body: JSON.stringify(body) });
  const ticket = await issueTicket(request({ role: "owner", userId: ownerId }), context);
  expect(ticket.status).toBe(role ? 200 : 404);
  if (role) {
    const { ticket: value } = await ticket.json();
    await expect(verifyBoardTicket(ticketKey(key), connectAudience, value, boardId)).resolves.toMatchObject({
      sub: role === "owner" ? ownerId : memberId, role, accessVersion: role === "owner" ? null : boardId,
    });
  }
  expect((await getThumbnail(request({}), context)).status).toBe(role ? 200 : 404);
  if (!role || role === "viewer") {
    expect((await clearThumbnail(new Request(url, { method: "DELETE" }), context)).status).toBe(404);
  }

  const mayGenerate = role === "owner" || role === "editor";
  expect((await generateFlowchart(request({ prompt: "A small workflow" }), context)).status).toBe(mayGenerate ? 200 : 403);
  const content = { title: "Test", elements: [{ id: "e1", type: "text", text: "A task" }], relationships: [] };
  expect((await summarize(request({ content }), context)).status).toBe(role ? 200 : 403);
  expect(mocks.rateLimit).toHaveBeenCalledTimes(role ? (mayGenerate ? 2 : 1) : 0);
  for (const [id] of mocks.rateLimit.mock.calls) expect(id).toBe(role === "owner" ? ownerId : memberId);
});
