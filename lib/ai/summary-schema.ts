import { z } from "zod";

export const summaryLimits = { overview: 600, point: 220, points: 8, action: 220, actions: 8 } as const;
const text = (max: number) => z.string().max(max).trim().min(1);

export const summarySchema = z.strictObject({
  overview: text(summaryLimits.overview),
  keyPoints: z.array(text(summaryLimits.point)).min(1).max(summaryLimits.points),
  actionItems: z.array(text(summaryLimits.action)).max(summaryLimits.actions),
});
export type BoardSummary = z.infer<typeof summarySchema>;

