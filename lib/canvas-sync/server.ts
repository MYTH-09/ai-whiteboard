import "server-only";

import { deleteAudience, memberAudience, signBoardTicket, ticketKey } from "./tickets";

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

export async function invalidateSyncedMember(boardId: string, ownerId: string, memberId: string) {
  try {
    const origin = process.env.SYNC_SERVER_INTERNAL_URL ?? "http://127.0.0.1:3001";
    const token = await signBoardTicket(ticketKey(process.env.SYNC_TICKET_SECRET),
      memberAudience, ownerId, boardId, { role: "owner", accessVersion: null, memberId });
    const response = await fetch(new URL(`/internal/boards/${boardId}/members/${memberId}`, origin), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error("Invalidation unavailable");
  } catch {
    console.warn("[canvas-sync] Member invalidation deferred to the next permission check.");
  }
}
