import { z } from "zod";
import { AIError } from "@/lib/ai/errors";
import { aiErrorResponse, aiResponseHeaders, BodyTooLarge, readAIJson } from "@/lib/ai/http";
import { summarizeBoard } from "@/lib/ai/summarize";

const bodySchema = z.strictObject({ content: z.unknown().nonoptional() });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ boardId: string }> },
) {
  try {
    const json = await readAIJson(request, 128 * 1024).catch((error) => {
      if (error instanceof BodyTooLarge) throw new AIError("BOARD_CONTENT_TOO_LARGE");
      throw new AIError("INVALID_BOARD_CONTENT");
    });
    const body = bodySchema.safeParse(json);
    if (!body.success) throw new AIError("INVALID_BOARD_CONTENT");
    const { boardId } = await params;
    const summary = await summarizeBoard(boardId, body.data.content);
    return Response.json({ summary }, { headers: aiResponseHeaders });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
