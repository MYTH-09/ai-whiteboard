import { PageRecordType, toRichText, type Editor, type TLNoteShape, type TLShapePartial } from "tldraw";
import { expect, it, vi } from "vitest";

import { insertBrainstorm } from "@/lib/brainstorm/insert";
import { brainstormSchema } from "@/lib/brainstorm/schema";

const result = { title: "Ideas", ideas: ["A tall note", "Second", "Third", "Fourth"] };

it("rejects empty, duplicate, oversized and non-semantic results", () => {
  for (const invalid of [
    { ...result, title: " " },
    { ...result, ideas: ["One", "Two"] },
    { ...result, ideas: ["One", " one ", "Two"] },
    { ...result, ideas: ["One", "Two", " "] },
    { ...result, ideas: ["One", "Two", "x".repeat(161)] },
    { ...result, ideas: Array.from({ length: 13 }, (_, i) => String(i)) },
    { ...result, x: 100 },
  ]) {
    expect(brainstormSchema.safeParse(invalid).success).toBe(false);
  }
  expect(brainstormSchema.parse(result)).toEqual(result);
});

function fixture() {
  const notes = new Map<string, TLShapePartial<TLNoteShape>>();
  const editor = {
    getIsReadonly: vi.fn(() => false),
    getCurrentPageId: () => PageRecordType.createId("test"),
    canCreateShapes: () => true,
    markHistoryStoppingPoint: vi.fn(() => "begin"),
    run: (fn: () => void) => fn(),
    createShapes: (shapes: TLShapePartial<TLNoteShape>[]) => shapes.forEach((shape) => notes.set(shape.id, shape)),
    getShape: (id: string) => notes.get(id),
    getShapePageBounds: vi.fn((id: string) => ({
      w: 220, h: JSON.stringify(notes.get(id)?.props?.richText).includes("A tall") ? 310 : 200,
    })),
    updateShapes: (shapes: TLShapePartial<TLNoteShape>[]) => shapes.forEach((shape) => {
      notes.set(shape.id, { ...notes.get(shape.id), ...shape });
    }),
    bailToMark: vi.fn(() => notes.clear()),
  };
  return { editor, instance: editor as unknown as Editor, notes };
}

it("inserts native notes with fresh IDs and spaces rows by measured heights", () => {
  const { instance, notes, editor } = fixture();
  const first = insertBrainstorm(instance, result, { x: 10, y: 40 });
  expect(notes.get(first[0])).toMatchObject({
    type: "note", x: 10, y: 40, props: { font: "draw", richText: toRichText("A tall note") },
  });
  expect(notes.get(first[1])).toMatchObject({ x: 262, y: 40 });
  expect(notes.get(first[3])).toMatchObject({ x: 10, y: 382 });
  expect(editor.markHistoryStoppingPoint).toHaveBeenCalledTimes(2);
  const next = insertBrainstorm(instance, result, { x: 1000, y: 40 });
  expect(new Set([...first, ...next]).size).toBe(8);
});

it("rejects read-only insertion and rolls back failed measurement", () => {
  const { instance, notes, editor } = fixture();
  editor.getIsReadonly.mockReturnValueOnce(true);
  expect(() => insertBrainstorm(instance, result, { x: 0, y: 0 })).toThrow(/read-only/);
  expect(notes.size).toBe(0);
  editor.getShapePageBounds.mockImplementationOnce(() => { throw new Error("fixture failure"); });
  expect(() => insertBrainstorm(instance, result, { x: 0, y: 0 })).toThrow(/Could not insert/);
  expect(editor.bailToMark).toHaveBeenCalledWith("begin");
  expect(notes.size).toBe(0);
});
