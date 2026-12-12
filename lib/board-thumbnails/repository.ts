import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import type { Board } from "@/lib/boards/types";
import type { Database } from "@/types/database";
import { thumbnailBucket } from "./storage";

type ThumbnailBoard = Pick<Board, "id" | "owner_id" | "thumbnail_path" | "thumbnail_version">;
export type ThumbnailImage = { bytes: Uint8Array<ArrayBuffer>; extension: "png" | "webp" };

export type ThumbnailImages = { light: ThumbnailImage; dark?: ThumbnailImage };

function darkPath(path: string) {
  return path.replace(/\.(png|webp)$/, ".dark.$1");
}

function thumbnailAdmin() {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Thumbnail storage is unavailable.");
  return createSupabaseClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function replaceBoardThumbnail(
  board: ThumbnailBoard,
  expectedVersion: string | null,
  images: ThumbnailImages | null,
  requester: { userId: string; accessVersion: string | null },
) {
  if (board.thumbnail_version !== expectedVersion) return false;

  const client = thumbnailAdmin();
  const version = crypto.randomUUID();
  const path = images ? `${board.id}/${version}.${images.light.extension}` : null;
  const bucket = client.storage.from(thumbnailBucket);
  const remove = async (...objects: string[]) => {
    try {
      const { error } = await bucket.remove(objects);
      if (error) throw error;
    } catch {
      console.warn("[board-thumbnail] Could not remove an obsolete object.");
    }
  };

  const staged: string[] = [];
  if (images && path) {
    const upload = async (object: string, image: ThumbnailImage) => {
      staged.push(object);
      const { error } = await bucket.upload(object, image.bytes, {
        contentType: `image/${image.extension}`,
        cacheControl: "60",
        upsert: false,
      });
      if (error) throw new Error("Thumbnail upload failed.");
    };
    try {
      await upload(path, images.light);
      if (images.dark) await upload(darkPath(path), images.dark);
    } catch (error) {
      await remove(...staged);
      throw error;
    }
  }

  const { data, error } = await client.rpc("publish_board_thumbnail", {
    p_board_id: board.id, p_requester_id: requester.userId, p_access_version: requester.accessVersion!,
    p_expected_version: expectedVersion!, p_path: path!, p_version: version,
  });
  // An ambiguous write failure may have committed. Leave the object intact for deletion cleanup.
  if (error) throw new Error("Thumbnail metadata update failed.");
  if (!data) {
    if (staged.length) await remove(...staged);
    return false;
  }
  if (board.thumbnail_path) await remove(board.thumbnail_path, darkPath(board.thumbnail_path));
  return true;
}

export async function signBoardThumbnails(boards: Board[]) {
  const paths = boards.flatMap((board) => board.thumbnail_path ? [board.thumbnail_path] : []);
  const previews = new Map<string, { light: string; dark?: string }>();
  if (paths.length === 0) return previews;
  try {
    const client = await createClient();
    const { data, error } = await client.storage.from(thumbnailBucket)
      .createSignedUrls(paths.flatMap((path) => [path, darkPath(path)]), 120);
    if (error) throw error;
    const signed = new Map(data.flatMap(({ path, signedUrl }) => path && signedUrl ? [[path, signedUrl] as const] : []));
    for (const path of paths) {
      const light = signed.get(path);
      if (light) previews.set(path, { light, dark: signed.get(darkPath(path)) });
    }
  } catch {
    console.warn("[board-thumbnail] Could not sign dashboard previews.");
  }
  return previews;
}
