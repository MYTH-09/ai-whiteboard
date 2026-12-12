import "server-only";

import { flowchartLimits, flowchartSchema, nodeTypes, type Flowchart } from "@/lib/flowchart/schema";
import { generateForBoard } from "./service";
import type { StructuredSchema } from "./schemas";

const text = { type: "string" };

const schema = {
  response: flowchartSchema,
  jsonSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      title: text,
      nodes: {
        type: "array", minItems: 1, maxItems: flowchartLimits.nodes,
        items: {
          type: "object", additionalProperties: false, required: ["id", "type", "label"],
          properties: { id: text, type: { type: "string", enum: [...nodeTypes] }, label: text },
        },
      },
      edges: {
        type: "array", maxItems: flowchartLimits.edges,
        items: {
          type: "object", additionalProperties: false, required: ["source", "target"],
          properties: { source: text, target: text, label: text },
        },
      },
    },
    required: ["title", "nodes", "edges"],
  },
} satisfies StructuredSchema<Flowchart>;

// Text limits are enforced by Zod. Gemini's supported schema subset omits maxLength.
const systemInstruction = `Convert the user's process description into a semantic directed flowchart.
Return only the JSON fields in the response schema. Use plain text, no coordinates, Mermaid, SVG, code or tldraw records.
Use at most ${flowchartLimits.nodes} nodes and ${flowchartLimits.edges} edges. Use unique IDs like n1 and n2, with only ASCII letters, digits, underscores or hyphens, starting with a letter or digit.
Use concise labels. Maximum lengths are ${flowchartLimits.title} characters for the title, ${flowchartLimits.nodeLabel} for node labels and ${flowchartLimits.edgeLabel} for edge labels.
Use start and end for terminators, process for actions, decision for conditions, and input_output for data entry or results.
Keep described branches, merges, cycles and disconnected parts. Use existing node IDs as edge endpoints. Omit labels on edges unless meaningful, and never repeat an edge with identical endpoints and label.`;

export function generateFlowchart(boardId: string, prompt: string) {
  return generateForBoard({ boardId, prompt, operation: "flowchart", systemInstruction, schema });
}
