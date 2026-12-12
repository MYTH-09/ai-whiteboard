import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";
import type { Board } from "@/lib/boards/types";
import type { Database } from "@/types/database";
import { thumbnailBucket } from "./storage";

type ThumbnailBoard = Pick<Board, "id" | "owner_id" | "thumbnail_path" | "thumbnail_version">;
export type ThumbnailImage = { bytes: Uint8Array<ArrayBuffer>; extension: "png" | "webp" };

export async function replaceBoardThumbnail(
  board: ThumbnailBoard,
  expectedVersion: string | null,
  image: ThumbnailImage | null,
) {
  if (board.thumbnail_version !== expectedVersion) return false;

  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret) throw new Error("Thumbnail storage is unavailable.");
  const client = createSupabaseClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const version = crypto.randomUUID();
  const path = image ? `${board.id}/${version}.${image.extension}` : null;
  const bucket = client.storage.from(thumbnailBucket);
  const remove = async (object: string) => {
    try {
      const { error } = await bucket.remove([object]);
      if (error) throw error;
    } catch {
      console.warn("[board-thumbnail] Could not remove an obsolete object.");
    }
  };

  if (image && path) {
    const { error } = await bucket.upload(path, image.bytes, {
      contentType: `image/${image.extension}`,
      cacheControl: "60",
      upsert: false,
    });
    if (error) throw new Error("Thumbnail upload failed.");
  }

  const update = client.from("boards")
    .update({ thumbnail_path: path, thumbnail_version: version })
    .eq("id", board.id)
    .eq("owner_id", board.owner_id);
  const conditional = expectedVersion === null
    ? update.is("thumbnail_version", null)
    : update.eq("thumbnail_version", expectedVersion);
  const { data, error } = await conditional.select("id").maybeSingle();
  // An ambiguous write failure may have committed. Leave the object intact for deletion cleanup.
  if (error) throw new Error("Thumbnail metadata update failed.");
  if (!data) {
    if (path) await remove(path);
    return false;
  }
  if (board.thumbnail_path) await remove(board.thumbnail_path);
  return true;
}

export async function signBoardThumbnails(boards: Board[]) {
  const paths = boards.flatMap((board) => board.thumbnail_path ? [board.thumbnail_path] : []);
  if (paths.length === 0) return new Map<string, string>();
  try {
    const client = await createClient();
    const { data, error } = await client.storage.from(thumbnailBucket).createSignedUrls(paths, 120);
    if (error) throw error;
    return new Map(data.flatMap(({ path, signedUrl }) => path && signedUrl ? [[path, signedUrl]] : []));
  } catch {
    console.warn("[board-thumbnail] Could not sign dashboard previews.");
    return new Map<string, string>();
  }
}
