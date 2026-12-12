import { z } from "zod";

export const boardContentLimits = {
  elements: 80,
  relationships: 120,
  text: 1_000,
  label: 240,
  title: 160,
  totalText: 12_000,
} as const;

const id = z.string().min(1).max(32).regex(/^[A-Za-z0-9_-]+$/);
const element = z.strictObject({
  id,
  type: z.enum(["text", "note", "geo", "frame", "arrow"]),
  text: z.string().max(boardContentLimits.text).trim(),
});
const relationship = z.strictObject({
  source: id,
  target: id,
  label: z.string().max(boardContentLimits.label).trim().min(1).optional(),
});

export const boardContentSchema = z.strictObject({
  title: z.string().max(boardContentLimits.title).trim().min(1),
  elements: z.array(element).max(boardContentLimits.elements),
  relationships: z.array(relationship).max(boardContentLimits.relationships),
}).superRefine(({ title, elements, relationships }, ctx) => {
  const ids = new Set<string>();
  elements.forEach(({ id }, index) => {
    if (ids.has(id)) ctx.addIssue({ code: "custom", message: "Duplicate element ID.", path: ["elements", index, "id"] });
    ids.add(id);
  });
  relationships.forEach(({ source, target }, index) => {
    if (!ids.has(source) || !ids.has(target)) {
      ctx.addIssue({ code: "custom", message: "Unknown relationship endpoint.", path: ["relationships", index] });
    }
  });
  const totalText = title.length + elements.reduce((sum, item) => sum + item.text.length, 0) +
    relationships.reduce((sum, item) => sum + (item.label?.length ?? 0), 0);
  if (totalText > boardContentLimits.totalText) {
    ctx.addIssue({ code: "custom", message: "Board text budget exceeded.", params: { reason: "size" } });
  }
  if (!elements.some(({ text }) => text) && !relationships.some(({ label }) => label)) {
    ctx.addIssue({ code: "custom", message: "No text to summarize.", params: { reason: "empty" } });
  }
});

export type BoardContent = z.infer<typeof boardContentSchema>;

export const boardContentMessages = {
  INVALID_BOARD_CONTENT: "Provide valid current-page board content.",
  EMPTY_BOARD_CONTENT: "This page has no text to summarize.",
  BOARD_CONTENT_TOO_LARGE: "This page is too large to summarize. Move some content to another page and try again.",
} as const;

export class BoardContentError extends Error {
  constructor(public readonly code: keyof typeof boardContentMessages) {
    super(boardContentMessages[code]);
    this.name = "BoardContentError";
  }
}

export function parseBoardContent(value: unknown): BoardContent {
  const result = boardContentSchema.safeParse(value);
  if (result.success) return result.data;
  if (result.error.issues.some((issue) =>
    issue.code === "too_big" || (issue.code === "custom" && issue.params?.reason === "size"),
  )) throw new BoardContentError("BOARD_CONTENT_TOO_LARGE");
  if (result.error.issues.every((issue) => issue.code === "custom" && issue.params?.reason === "empty")) {
    throw new BoardContentError("EMPTY_BOARD_CONTENT");
  }
  throw new BoardContentError("INVALID_BOARD_CONTENT");
}
