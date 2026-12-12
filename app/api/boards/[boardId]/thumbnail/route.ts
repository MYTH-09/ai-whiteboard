import { revalidatePath } from "next/cache";

import { BoardError } from "@/lib/boards/errors";
import { requireBoardAccess } from "@/lib/boards/authorization";
import { boardIdSchema } from "@/lib/boards/validation";
import { replaceBoardThumbnail, type ThumbnailImage, type ThumbnailImages } from "@/lib/board-thumbnails/repository";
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
    const { board } = await requireBoardAccess((await params).boardId, "read");
    return Response.json({ version: board.thumbnail_version }, { headers });
  } catch (error) {
    return failure(error);
  }
}

async function readBody(body: ReadableStream<Uint8Array> | null, limit: number) {
  const reader = body?.getReader();
  if (!reader) return null;
  const parts: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > limit) {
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
  return bytes;
}

function parseImage(bytes: Uint8Array<ArrayBuffer> | null, mime: string): ThumbnailImage | null {
  if (!bytes || bytes.length > maxThumbnailBytes) return null;
  const extension = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : null;
  if (!extension) return null;
  const matches = (start: number, magic: number[]) =>
    magic.every((byte, index) => bytes[start + index] === byte);
  const valid = extension === "png"
    ? matches(0, [137, 80, 78, 71, 13, 10, 26, 10])
    : matches(0, [82, 73, 70, 70]) && matches(8, [87, 69, 66, 80]);
  return valid ? { bytes, extension } : null;
}

async function update(request: Request, { params }: Context) {
  try {
    const access = await requireBoardAccess((await params).boardId, "editCanvas");
    const { board } = access;
    const version = request.headers.get("x-thumbnail-version");
    const expected = version === "none" ? null : boardIdSchema.safeParse(version);
    if (expected && !expected.success) return new Response(null, { status: 400, headers });
    const expectedVersion = expected?.data ?? null;
    if (board.thumbnail_version !== expectedVersion) {
      return new Response(null, { status: 409, headers });
    }

    let images: ThumbnailImages | null = null;
    if (request.method === "PUT") {
      const mime = request.headers.get("content-type") ?? "";
      if (mime.startsWith("multipart/form-data;")) {
        const body = await readBody(request.body, 2 * maxThumbnailBytes + 4096);
        if (!body) return new Response(null, { status: 413, headers });
        const form = await new Response(body, { headers: { "Content-Type": mime } })
          .formData().catch(() => null);
        const lightFile = form?.get("light");
        const darkFile = form?.get("dark");
        if (!(lightFile instanceof File) || !(darkFile instanceof File)) {
          return new Response(null, { status: 400, headers });
        }
        const light = parseImage(new Uint8Array(await lightFile.arrayBuffer()), lightFile.type);
        const dark = parseImage(new Uint8Array(await darkFile.arrayBuffer()), darkFile.type);
        if (!light || !dark || light.extension !== dark.extension) {
          return new Response(null, { status: 400, headers });
        }
        images = { light, dark };
      } else {
        if (mime !== "image/png" && mime !== "image/webp") {
          return new Response(null, { status: 415, headers });
        }
        const light = parseImage(await readBody(request.body, maxThumbnailBytes), mime);
        if (!light) return new Response(null, { status: 400, headers });
        images = { light };
      }
    }

    if (!(await replaceBoardThumbnail(board, expectedVersion, images, access))) {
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
