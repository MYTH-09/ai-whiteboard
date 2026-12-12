import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../types/database";

export const thumbnailBucket = "board-thumbnails";
export const maxThumbnailBytes = 1024 * 1024;

export async function removeBoardThumbnails(client: SupabaseClient<Database>, boardId: string) {
  const bucket = client.storage.from(thumbnailBucket);
  for (;;) {
    const { data, error } = await bucket.list(boardId, { limit: 100 });
    if (error) throw new Error("Could not list board thumbnails.");
    if (data.length === 0) return;
    const removed = await bucket.remove(data.map(({ name }) => `${boardId}/${name}`));
    if (removed.error || removed.data.length === 0) {
      throw new Error("Could not remove board thumbnails.");
    }
  }
}
