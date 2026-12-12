import "server-only";

import { deleteAudience, signBoardTicket, ticketKey } from "./tickets";

export async function deleteSyncedBoard(boardId: string, userId: string) {
  const origin = process.env.SYNC_SERVER_INTERNAL_URL ?? "http://127.0.0.1:3001";
  const token = await signBoardTicket(
    ticketKey(process.env.SYNC_TICKET_SECRET),
    deleteAudience,
    userId,
    boardId,
  );
  const response = await fetch(new URL(`/internal/boards/${boardId}`, origin), {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 404) return false;
  if (!response.ok) throw new Error(`Sync deletion returned HTTP ${response.status}.`);
  return true;
}
