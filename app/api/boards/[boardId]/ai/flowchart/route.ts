import { AIError } from "@/lib/ai/errors";
import { generateFlowchart } from "@/lib/ai/flowchart";
import { aiErrorResponse, aiResponseHeaders, promptBodySchema, readAIJson } from "@/lib/ai/http";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ boardId: string }> },
) {
  try {
    const body = promptBodySchema.safeParse(await readAIJson(request).catch(() => null));
    if (!body.success) throw new AIError("INVALID_INPUT");
    const { boardId } = await params;
    const graph = await generateFlowchart(boardId, body.data.prompt);
    return Response.json({ graph }, { headers: aiResponseHeaders });
  } catch (error) {
    return aiErrorResponse(error);
  }
}
