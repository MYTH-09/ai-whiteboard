import { BoardError } from "@/lib/boards/errors";
import { requireBoardAccess } from "@/lib/boards/authorization";
import { connectAudience, signBoardTicket, ticketKey } from "@/lib/canvas-sync/tickets";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ boardId: string }> },
) {
  try {
    const { boardId } = await params;
    const { board, userId, role, accessVersion, name } = await requireBoardAccess(boardId, "read");
    const ticket = await signBoardTicket(
      ticketKey(process.env.SYNC_TICKET_SECRET),
      connectAudience,
      userId,
      board.id,
      { role, accessVersion, name },
    );
    return Response.json({ ticket }, { headers });
  } catch (error) {
    if (error instanceof BoardError) {
      if (error.code === "UNAUTHENTICATED") {
        return Response.json({ error: "Sign in required." }, { status: 401, headers });
      }
      if (error.code === "NOT_FOUND" || error.code === "INVALID_INPUT") {
        return Response.json({ error: "Board not found." }, { status: 404, headers });
      }
    }
    console.error("[sync-ticket] Unable to issue ticket.");
    return Response.json({ error: "Sync unavailable." }, { status: 503, headers });
  }
}
