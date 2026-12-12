import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ board: vi.fn(), rate: vi.fn(), gemini: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/boards/authorization", () => ({ requireBoardAccess: mocks.board }));
vi.mock("@/lib/ai/rate-limit", () => ({ acquireAIRequest: mocks.rate }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class { models = { generateContent: mocks.gemini }; },
  ApiError: class extends Error {},
}));

import { POST } from "@/app/api/boards/[boardId]/ai/flowchart/route";
import { AIError } from "@/lib/ai/errors";
import { BoardError } from "@/lib/boards/errors";

const boardId = "550e8400-e29b-41d4-a716-446655440000";
const params = Promise.resolve({ boardId });
const submit = (body: unknown) => POST(new Request("http://localhost", {
  method: "POST", body: JSON.stringify(body),
}), { params });
const graph = {
  title: "Start",
  nodes: [{ id: "start", type: "start", label: "Begin" }],
  edges: [],
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("GEMINI_API_KEY", "mock-key");
  vi.stubEnv("GEMINI_MODEL", "gemini-mock");
  vi.spyOn(console, "info").mockImplementation(() => {});
  mocks.board.mockResolvedValue({ userId: boardId });
  mocks.rate.mockResolvedValue(async () => {});
  mocks.gemini.mockResolvedValue({ text: JSON.stringify(graph), candidates: [{ finishReason: "STOP" }] });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("returns only the validated semantic graph and uses a structured Gemini schema", async () => {
  const res = await submit({ prompt: "Describe a flow" });
  expect(res.status).toBe(200);
  expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  expect(await res.json()).toEqual({ graph });
  expect(mocks.board).toHaveBeenCalledWith(boardId, "generateAI", undefined);
  expect(mocks.gemini).toHaveBeenCalledWith(expect.objectContaining({
    contents: "Describe a flow",
    config: expect.objectContaining({
      responseMimeType: "application/json",
      responseJsonSchema: expect.objectContaining({ additionalProperties: false }),
    }),
  }));
});

it.each([["UNAUTHENTICATED", 401], ["NOT_FOUND", 403]] as const)(
  "rejects %s before rate limiting or Gemini",
  async (code, status) => {
    mocks.board.mockRejectedValue(new BoardError(code, "private detail"));
    const response = await submit({ prompt: "Describe a flow" });
    expect(response.status).toBe(status);
    expect(await response.text()).not.toContain("private detail");
    expect(mocks.rate).not.toHaveBeenCalled();
    expect(mocks.gemini).not.toHaveBeenCalled();
  },
);

it("rejects oversize input, rate-limit errors and invalid provider graphs", async () => {
  expect((await submit({ prompt: "a".repeat(4001) })).status).toBe(400);
  mocks.rate.mockRejectedValueOnce(new AIError("RATE_LIMITED"));
  expect((await submit({ prompt: "Describe a flow" })).status).toBe(429);
  expect(mocks.gemini).not.toHaveBeenCalled();
  mocks.gemini.mockResolvedValueOnce({
    text: JSON.stringify({ ...graph, edges: [{ source: "start", target: "missing" }] }),
    candidates: [{ finishReason: "STOP" }],
  });
  const invalid = await submit({ prompt: "Describe a flow" });
  expect(invalid.status).toBe(502);
  expect(await invalid.json()).toEqual({ error: { code: "INVALID_RESPONSE", message: "AI returned an invalid response." } });
});
