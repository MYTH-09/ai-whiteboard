import { useCallback } from "react";
import { useSync } from "@tldraw/sync";
import { type TLAssetStore } from "tldraw";

const disabledAssetStore: TLAssetStore = {
  async upload() {
    throw new Error("Canvas asset uploads are unavailable.");
  },
  resolve: () => null,
};

export type TicketFailure = "unauthorized" | "unavailable";

export function useBoardDocument(
  boardId: string,
  onTicketFailure: (failure: TicketFailure | null) => void,
) {
  const uri = useCallback(async () => {
    let denied = false;
    try {
      const response = await fetch(`/api/boards/${boardId}/sync-ticket`, {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });
      denied = response.status === 401 || response.status === 404;
      if (!response.ok) throw new Error("Canvas ticket request failed.");
      const { ticket } = await response.json() as { ticket: string };
      const endpoint = process.env.NEXT_PUBLIC_SYNC_SERVER_URL ?? "ws://localhost:3001";
      const url = new URL(`/connect/${boardId}`, endpoint);
      url.searchParams.set("ticket", ticket);
      onTicketFailure(null);
      return url.toString();
    } catch {
      onTicketFailure(denied ? "unauthorized" : "unavailable");
      throw new Error("Could not obtain a canvas connection ticket.");
    }
  }, [boardId, onTicketFailure]);

  return useSync({ uri, assets: disabledAssetStore });
}
