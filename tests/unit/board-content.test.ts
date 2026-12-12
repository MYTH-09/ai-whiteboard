import { createShapeId, toRichText, type Editor, type TLShape, type TLShapeId } from "tldraw";
import { expect, it } from "vitest";

import { extractBoardContent } from "@/lib/board-content/extract";
import { boardContentSchema, parseBoardContent } from "@/lib/board-content/schema";

function shape(id: string, type: TLShape["type"], props: Record<string, unknown> = {}) {
  return { id: createShapeId(id), type, props };
}

function fixture(shapes: ReturnType<typeof shape>[], links: Record<string, [TLShapeId, TLShapeId]> = {}) {
  return {
    getCurrentPageShapesSorted: () => shapes,
    getTextOptions: () => ({}),
    getBindingsFromShape: (id: string) => (links[id] ?? []).map((toId, index) => ({
      toId, props: { terminal: index ? "end" : "start" },
    })),
  } as unknown as Editor;
}

it("extracts plain rich text and preserves bound arrow labels and structural endpoints", () => {
  const rich = {
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "Formatted text", marks: [{ type: "bold" }] }] }],
  };
  const note = shape("note", "note", { richText: rich, color: "yellow" });
  const text = shape("text", "text", { richText: toRichText("Owner\nFollow-up") });
  const geo = shape("geo", "geo", { richText: toRichText("Decision") });
  const blank = shape("blank", "geo", { richText: toRichText("") });
  const frame = shape("frame", "frame", { name: "Discussion" });
  const arrow = shape("arrow", "arrow", { richText: toRichText("Requires") });
  const unlabeled = shape("unlabeled", "arrow", { richText: toRichText("") });
  const lone = shape("lone", "arrow", { richText: toRichText("Free label") });
  const draw = shape("draw", "draw", { segments: [] });
  const editor = fixture([note, text, geo, blank, frame, arrow, unlabeled, lone, draw], {
    [arrow.id]: [note.id, blank.id], [unlabeled.id]: [blank.id, geo.id],
  });
  const result = extractBoardContent(editor, "Planning");
  expect(result).toEqual({
    title: "Planning",
    elements: [
      { id: "e1", type: "note", text: "Formatted text" },
      { id: "e2", type: "text", text: "Owner\nFollow-up" },
      { id: "e3", type: "geo", text: "Decision" },
      { id: "e4", type: "geo", text: "" },
      { id: "e5", type: "frame", text: "Discussion" },
      { id: "e6", type: "arrow", text: "Free label" },
    ],
    relationships: [
      { source: "e1", target: "e4", label: "Requires" },
      { source: "e4", target: "e3" },
    ],
  });
  expect(extractBoardContent(editor, "Planning")).toEqual(result);
});

it("reports empty and excessive content explicitly", () => {
  for (const editor of [fixture([]), fixture([shape("draw", "draw")])]) {
    expect(() => extractBoardContent(editor, "Planning")).toThrow(/no text/);
  }
  const manyNotes = Array.from({ length: 81 }, (_, index) => shape(String(index), "note", {
    richText: toRichText("Some text"),
  }));
  expect(() => extractBoardContent(fixture(manyNotes), "Planning")).toThrow(/too large/);
  const longText = Array.from({ length: 13 }, (_, index) => ({
    id: String(index), type: "text", text: "a".repeat(1000),
  }));
  expect(() => parseBoardContent({ title: "Planning", elements: longText, relationships: [] }))
    .toThrow(/too large/);
});

it("rejects client-supplied unknown fields, duplicate IDs and dangling relationships", () => {
  const element = { id: "e1", type: "note", text: "Idea" };
  const content = { title: "Planning", elements: [element], relationships: [] };
  for (const invalid of [
    { ...content, snapshot: {} },
    { ...content, elements: [element, element] },
    { ...content, relationships: [{ source: "e1", target: "missing" }] },
  ]) expect(boardContentSchema.safeParse(invalid).success).toBe(false);
});
