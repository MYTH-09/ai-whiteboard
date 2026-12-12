import { generateBrainstorm } from "@/lib/ai/brainstorm";
import { AIError } from "@/lib/ai/errors";
import { aiErrorResponse, aiResponseHeaders, promptBodySchema, readAIJson } from "@/lib/ai/http";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ boardId: string }> },
) {
  try {
    const body = promptBodySchema.safeParse(await readAIJson(request).catch(() => null));
    if (!body.success) throw new AIError("INVALID_INPUT");
    const { boardId } = await params;
    const brainstorm = await generateBrainstorm(boardId, body.data.prompt);
    return Response.json({ brainstorm }, { headers: aiResponseHeaders });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
