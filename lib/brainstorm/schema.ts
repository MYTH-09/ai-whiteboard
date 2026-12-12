import { z } from "zod";

export const brainstormLimits = { minIdeas: 3, maxIdeas: 12, idea: 160, title: 100 } as const;

export const brainstormSchema = z.strictObject({
  title: z.string().max(brainstormLimits.title).trim().min(1),
  ideas: z.array(z.string().max(brainstormLimits.idea).trim().min(1))
    .min(brainstormLimits.minIdeas).max(brainstormLimits.maxIdeas),
}).refine(({ ideas }) => new Set(ideas.map((idea) =>
  idea.normalize("NFKC").toLowerCase().replace(/\s+/g, " "),
)).size === ideas.length, { path: ["ideas"], message: "Ideas must be distinct." });

export type Brainstorm = z.infer<typeof brainstormSchema>;
