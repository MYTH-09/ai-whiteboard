import "server-only";

import { brainstormLimits, brainstormSchema, type Brainstorm } from "@/lib/brainstorm/schema";
import type { StructuredSchema } from "./schemas";
import { generateForBoard } from "./service";

const schema = {
  response: brainstormSchema,
  jsonSchema: {
    type: "object",
    additionalProperties: false,
    required: ["title", "ideas"],
    properties: {
      title: { type: "string" },
      ideas: {
        type: "array", minItems: brainstormLimits.minIdeas, maxItems: brainstormLimits.maxIdeas,
        items: { type: "string" },
      },
    },
  },
} satisfies StructuredSchema<Brainstorm>;

const systemInstruction = `Brainstorm relevant, concise and distinct ideas for the user's prompt.
Return a plain-text title of at most ${brainstormLimits.title} characters and ${brainstormLimits.minIdeas} to ${brainstormLimits.maxIdeas} ideas, each no more than ${brainstormLimits.idea} characters.
Return only semantic content in the requested JSON fields. Omit coordinates, colors, formatting and canvas records.`;

export function generateBrainstorm(boardId: string, prompt: string) {
  return generateForBoard({ boardId, prompt, operation: "brainstorm", systemInstruction, schema });
}
