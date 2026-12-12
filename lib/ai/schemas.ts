import { z } from "zod";

import { AIError } from "./errors";

export type StructuredSchema<T> = {
  response: z.ZodType<T>;
  jsonSchema: Record<string, unknown>;
};

export const promptInput = z.string().max(4_000).trim().min(1);

export function parseStructuredResponse<T>(text: string | undefined, schema: StructuredSchema<T>): T {
  try {
    if (!text) throw new Error();
    const result = schema.response.safeParse(JSON.parse(text));
    if (result.success) return result.data;
  } catch {
    // The provider payload and validation diagnostics can contain private data.
  }
  throw new AIError("INVALID_RESPONSE");
}

export const exampleSchema = {
  response: z.strictObject({ value: z.literal("ready") }),
  jsonSchema: {
    type: "object",
    properties: { value: { type: "string", enum: ["ready"] } },
    required: ["value"],
    additionalProperties: false,
  },
} satisfies StructuredSchema<{ value: "ready" }>;
