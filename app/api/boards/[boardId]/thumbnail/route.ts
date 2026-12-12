import { revalidatePath } from "next/cache";

import { BoardError } from "@/lib/boards/errors";
import { getBoard } from "@/lib/boards/repository";
import { boardIdSchema } from "@/lib/boards/validation";
import { replaceBoardThumbnail, type ThumbnailImage } from "@/lib/board-thumbnails/repository";
import { maxThumbnailBytes } from "@/lib/board-thumbnails/storage";

type Context = { params: Promise<{ boardId: string }> };
const headers = { "Cache-Control": "private, no-store" };

function failure(error: unknown) {
  if (error instanceof BoardError) {
    if (error.code === "UNAUTHENTICATED") return new Response(null, { status: 401, headers });
    if (error.code === "NOT_FOUND" || error.code === "INVALID_INPUT") {
      return new Response(null, { status: 404, headers });
    }
  }
  console.warn("[board-thumbnail] Request failed.");
  return new Response(null, { status: 503, headers });
}

export async function GET(_request: Request, { params }: Context) {
  try {
    const board = await getBoard((await params).boardId);
    return Response.json({ version: board.thumbnail_version }, { headers });
  } catch (error) {
    return failure(error);
  }
}

async function readImage(request: Request, extension: ThumbnailImage["extension"]) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const parts: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > maxThumbnailBytes) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  const matches = (start: number, magic: number[]) =>
    magic.every((byte, index) => bytes[start + index] === byte);
  const valid = extension === "png"
    ? matches(0, [137, 80, 78, 71, 13, 10, 26, 10])
    : matches(0, [82, 73, 70, 70]) && matches(8, [87, 69, 66, 80]);
  return valid ? { bytes, extension } : null;
}

async function update(request: Request, { params }: Context) {
  try {
    const board = await getBoard((await params).boardId);
    const version = request.headers.get("x-thumbnail-version");
    const expected = version === "none" ? null : boardIdSchema.safeParse(version);
    if (expected && !expected.success) return new Response(null, { status: 400, headers });
    const expectedVersion = expected?.data ?? null;
    if (board.thumbnail_version !== expectedVersion) {
      return new Response(null, { status: 409, headers });
    }

    let image: ThumbnailImage | null = null;
    if (request.method === "PUT") {
      const mime = request.headers.get("content-type");
      if (mime !== "image/png" && mime !== "image/webp") {
        return new Response(null, { status: 415, headers });
      }
      image = await readImage(request, mime === "image/png" ? "png" : "webp");
      if (!image) return new Response(null, { status: 400, headers });
    }

    if (!(await replaceBoardThumbnail(board, expectedVersion, image))) {
      return new Response(null, { status: 409, headers });
    }
    revalidatePath("/dashboard");
    return new Response(null, { status: 204, headers });
  } catch (error) {
    return failure(error);
  }
}

export const PUT = update;
export const DELETE = update;
