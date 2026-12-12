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
    const { data, error } = await client.storage.from(thumbnailBucket).createSignedUrls(paths, 120);
    if (error) throw error;
    for (const { path, signedUrl } of data) {
      if (path && signedUrl) previews.set(path, { light: signedUrl });
    }
    if (previews.size) {
      // Only sign siblings of primary objects that passed the user's Storage RLS check.
      const darkPaths = new Map([...previews].map(([path, preview]) => [darkPath(path), preview]));
      const variants = await thumbnailAdmin().storage.from(thumbnailBucket)
        .createSignedUrls([...darkPaths.keys()], 120);
      for (const { path, signedUrl } of variants.data ?? []) {
        const preview = path && darkPaths.get(path);
        if (preview && signedUrl) preview.dark = signedUrl;
      }
    }
  } catch {
    console.warn("[board-thumbnail] Could not sign dashboard previews.");
  }
  return previews;
}
