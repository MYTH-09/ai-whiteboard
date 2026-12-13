import { afterEach, expect, it, vi } from "vitest";
import { removeBoardThumbnails } from "@/lib/board-thumbnails/storage";

afterEach(() => vi.unstubAllGlobals());

it("uses one cleanup deadline for Storage list and delete requests", async () => {
  const controller = new AbortController();
  const calls: { method?: string; signal?: AbortSignal | null }[] = [];
  let startDelete!: () => void;
  const deleting = new Promise<void>((resolve) => { startDelete = resolve; });
  vi.stubGlobal("fetch", vi.fn(async (_url: string, init?: RequestInit) => {
    calls.push({ method: init?.method, signal: init?.signal });
    if (init?.method === "POST") return Response.json([{ name: "preview.png" }]);
    return new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
      startDelete();
    });
  }));

  const result = removeBoardThumbnails("http://127.0.0.1:54321", "fixture", "test-board", controller.signal);
  const rejected = expect(result).rejects.toThrow();
  await deleting;
  controller.abort();
  await rejected;
  expect(calls.map(({ method }) => method)).toEqual(["POST", "DELETE"]);
  expect(calls.every(({ signal }) => signal?.aborted)).toBe(true);
});
