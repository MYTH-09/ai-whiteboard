import { afterEach, expect, it, vi } from "vitest";

import { createThumbnailScheduler } from "@/lib/board-thumbnails/scheduler";

afterEach(() => vi.useRealTimers());

it("debounces edits and publishes the trailing edit at the next write window", async () => {
  vi.useFakeTimers();
  const writes: number[] = [];
  const scheduler = createThumbnailScheduler(async ({ beginWrite }) => {
    if (beginWrite()) writes.push(Date.now());
  });
  scheduler.setOnline(true);
  await vi.advanceTimersByTimeAsync(4_000);
  expect(writes).toEqual([]);
  scheduler.changed();
  await vi.advanceTimersByTimeAsync(2_000);
  scheduler.changed();
  await vi.advanceTimersByTimeAsync(2_999);
  expect(writes).toEqual([]);
  await vi.advanceTimersByTimeAsync(1);
  expect(writes).toHaveLength(1);
  scheduler.changed();
  await vi.advanceTimersByTimeAsync(29_999);
  expect(writes).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(writes[1] - writes[0]).toBe(30_000);
  scheduler.dispose();
});

it("discards stale exports and waits for a connected document before writing", async () => {
  vi.useFakeTimers();
  let finish!: () => void;
  const exportPending = new Promise<void>((resolve) => { finish = resolve; });
  const writes = vi.fn();
  const publish = vi.fn(async ({ beginWrite }: { beginWrite: () => boolean }) => {
    await exportPending;
    if (beginWrite()) writes();
  });
  const scheduler = createThumbnailScheduler(publish);
  scheduler.changed();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(publish).not.toHaveBeenCalled();
  scheduler.setOnline(true);
  await vi.advanceTimersByTimeAsync(3_000);
  scheduler.changed();
  scheduler.setOnline(false);
  finish();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(writes).not.toHaveBeenCalled();
  scheduler.setOnline(true);
  await vi.advanceTimersByTimeAsync(3_000);
  expect(writes).toHaveBeenCalledTimes(1);
  scheduler.dispose();
  scheduler.changed();
  await vi.advanceTimersByTimeAsync(30_000);
  expect(writes).toHaveBeenCalledTimes(1);
});
