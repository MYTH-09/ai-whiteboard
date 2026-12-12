import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  generate: vi.fn(), board: vi.fn(), acquire: vi.fn(), release: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/boards/repository", () => ({ getBoard: mocks.board }));
vi.mock("@/lib/ai/rate-limit", () => ({ acquireAIRequest: mocks.acquire }));
vi.mock("@google/genai", () => ({
  GoogleGenAI: class { models = { generateContent: mocks.generate }; },
  ApiError: class extends Error {
    constructor(public info: { status: number; message: string }) { super(info.message); }
    get status() { return this.info.status; }
  },
}));

import { ApiError } from "@google/genai";
import { generateForBoard } from "@/lib/ai/service";
import { exampleSchema } from "@/lib/ai/schemas";
import { BoardError } from "@/lib/boards/errors";

const request = {
  boardId: "550e8400-e29b-41d4-a716-446655440000",
  operation: "structured_smoke",
  prompt: "Return the sample status.",
  systemInstruction: "Use the specified schema.",
  schema: exampleSchema,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("GEMINI_API_KEY", "fixture-key");
  vi.stubEnv("GEMINI_MODEL", "gemini-test");
  vi.stubEnv("AI_TIMEOUT_MS", "1000");
  vi.spyOn(console, "info").mockImplementation(() => {});
  mocks.board.mockResolvedValue({ id: request.boardId, owner_id: request.boardId });
  mocks.acquire.mockResolvedValue(mocks.release);
  mocks.release.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const providerResponse = (text: string) => ({ text, candidates: [{ finishReason: "STOP" }] });

it("requests native JSON, validates output and releases the lease", async () => {
  mocks.generate.mockResolvedValue(providerResponse('{"value":"ready"}'));
  await expect(generateForBoard(request)).resolves.toEqual({ value: "ready" });
  expect(mocks.generate).toHaveBeenCalledWith(expect.objectContaining({
    config: expect.objectContaining({
      responseMimeType: "application/json",
      responseJsonSchema: exampleSchema.jsonSchema,
      abortSignal: expect.any(AbortSignal),
      httpOptions: { retryOptions: { attempts: 1 } },
    }),
  }));
  expect(mocks.release).toHaveBeenCalledOnce();
});

it.each(["not JSON", '{"value":"other"}'])("rejects invalid provider responses", async (text) => {
  mocks.generate.mockResolvedValue(providerResponse(text));
  await expect(generateForBoard(request)).rejects.toMatchObject({ code: "INVALID_RESPONSE" });
  expect(mocks.generate).toHaveBeenCalledOnce();
  expect(mocks.release).toHaveBeenCalledOnce();
});

it("rejects absent configuration and oversized prompts before contacting Gemini", async () => {
  await expect(generateForBoard({ ...request, prompt: "a".repeat(4001) }))
    .rejects.toMatchObject({ code: "INVALID_INPUT" });
  vi.stubEnv("GEMINI_API_KEY", "");
  await expect(generateForBoard(request)).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
  expect(mocks.acquire).not.toHaveBeenCalled();
  expect(mocks.generate).not.toHaveBeenCalled();
});

it.each([
  ["UNAUTHENTICATED", "UNAUTHENTICATED"],
  ["NOT_FOUND", "FORBIDDEN"],
] as const)("maps board access failure %s without calling the limiter or Gemini", async (cause, code) => {
  mocks.board.mockRejectedValue(new BoardError(cause, "private lookup details"));
  await expect(generateForBoard(request)).rejects.toMatchObject({ code });
  expect(mocks.acquire).not.toHaveBeenCalled();
  expect(mocks.generate).not.toHaveBeenCalled();
});

it.each([
  [429, "rate exceeded", "PROVIDER_RATE_LIMITED"],
  [429, "daily quota", "QUOTA_EXHAUSTED"],
  [404, "missing model", "MODEL_UNAVAILABLE"],
  [500, "backend failure", "UNAVAILABLE"],
] as const)("sanitizes provider failures with status %s", async (status, message, code) => {
  mocks.generate.mockRejectedValue(new ApiError({ status, message }));
  await expect(generateForBoard(request)).rejects.toMatchObject({ code });
  expect(mocks.generate).toHaveBeenCalledOnce();
});

it("retries transient unavailable responses once", async () => {
  mocks.generate.mockRejectedValueOnce(new ApiError({ status: 503, message: "busy" }))
    .mockResolvedValueOnce(providerResponse('{"value":"ready"}'));
  await expect(generateForBoard(request)).resolves.toEqual({ value: "ready" });
  expect(mocks.generate).toHaveBeenCalledTimes(2);
});

it("aborts the actual SDK request at the deadline and lets its lease expire", async () => {
  vi.useFakeTimers();
  mocks.generate.mockImplementation(({ config }: { config: { abortSignal: AbortSignal } }) =>
    new Promise((_, reject) => config.abortSignal.addEventListener("abort", () => reject(new Error()), { once: true })),
  );
  const result = expect(generateForBoard(request)).rejects.toMatchObject({ code: "TIMEOUT" });
  await vi.advanceTimersByTimeAsync(1000);
  await result;
  expect(mocks.generate).toHaveBeenCalledOnce();
  expect(mocks.release).not.toHaveBeenCalled();
});
