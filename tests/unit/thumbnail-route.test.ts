import { beforeEach, expect, it, vi } from "vitest";

import { BoardError } from "@/lib/boards/errors";

const mocks = vi.hoisted(() => ({ requireBoardAccess: vi.fn(), replace: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/boards/authorization", () => ({ requireBoardAccess: mocks.requireBoardAccess }));
vi.mock("@/lib/board-thumbnails/repository", () => ({ replaceBoardThumbnail: mocks.replace }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));

import { DELETE, GET, PUT } from "@/app/api/boards/[boardId]/thumbnail/route";

const id = "550e8400-e29b-41d4-a716-446655440000";
const version = "550e8400-e29b-41d4-a716-446655440001";
const context = { params: Promise.resolve({ boardId: id }) };
const url = `http://localhost/api/boards/${id}/thumbnail`;
const pngSignature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const upload = (expectedVersion: string) => new Request(url, {
  method: "PUT",
  headers: { "x-thumbnail-version": expectedVersion, "Content-Type": "image/png" },
  body: pngSignature,
});

beforeEach(() => vi.resetAllMocks());

it("protects thumbnail reads and writes with existing board authorization", async () => {
  mocks.requireBoardAccess.mockRejectedValue(new BoardError("UNAUTHENTICATED", "Signed out"));
  expect((await GET(new Request(url), context)).status).toBe(401);
  mocks.requireBoardAccess.mockRejectedValue(new BoardError("NOT_FOUND", "Board not found"));
  expect((await PUT(upload(version), context)).status).toBe(404);
  expect((await DELETE(new Request(url, { method: "DELETE" }), context)).status).toBe(404);
  expect(mocks.replace).not.toHaveBeenCalled();
});

it("rejects stale revisions before upload and invalidates dashboard only for accepted writes", async () => {
  mocks.requireBoardAccess.mockResolvedValue({ board: { id, thumbnail_version: version }, userId: id, accessVersion: null });
  expect((await PUT(upload("none"), context)).status).toBe(409);
  expect(mocks.replace).not.toHaveBeenCalled();

  mocks.replace.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  expect((await PUT(upload(version), context)).status).toBe(409);
  expect(mocks.revalidate).not.toHaveBeenCalled();
  expect((await PUT(upload(version), context)).status).toBe(204);
  expect(mocks.replace).toHaveBeenLastCalledWith(
    expect.objectContaining({ id }),
    version,
    { light: { extension: "png", bytes: pngSignature } },
    expect.objectContaining({ userId: id }),
  );
  expect(mocks.revalidate).toHaveBeenCalledWith("/dashboard");
});


it("publishes both variants in one versioned write", async () => {
  mocks.requireBoardAccess.mockResolvedValue({ board: { id, thumbnail_version: version }, userId: id, accessVersion: null });
  mocks.replace.mockResolvedValue(true);
  const body = new FormData();
  body.set("light", new Blob([pngSignature], { type: "image/png" }));
  body.set("dark", new Blob([pngSignature], { type: "image/png" }));
  const request = new Request(url, {
    method: "PUT", body, headers: { "x-thumbnail-version": version },
  });
  expect((await PUT(request, context)).status).toBe(204);
  const variant = { extension: "png", bytes: pngSignature };
  expect(mocks.replace).toHaveBeenCalledWith(expect.objectContaining({ id }), version, {
    light: variant,
    dark: variant,
  }, expect.objectContaining({ userId: id }));
});
