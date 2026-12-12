"use client";

import { createShapeId, toRichText, type Editor, type TLNoteShape, type TLShapePartial } from "tldraw";
import { insertCanvasShapes } from "@/lib/canvas/insert-shapes";
import { brainstormSchema, type Brainstorm } from "./schema";

const colors = ["yellow", "light-blue", "light-green"] as const;
const columns = 3;
const gap = 32;

export async function prepareBrainstormNoteFont(editor: Editor) {
  const faces = editor.getCurrentTheme().fonts.draw.faces ?? [];
  const regular = faces.find(({ weight, style }) =>
    (!weight || weight === "normal") && (!style || style === "normal"),
  );
  if (regular) await editor.fonts.ensureFontIsLoaded(regular);
}

export function insertBrainstorm(editor: Editor, brainstorm: Brainstorm, position: { x: number; y: number }) {
  if (editor.getIsReadonly()) throw new Error("Cannot insert into a read-only canvas.");
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) {
    throw new Error("Invalid canvas insertion position.");
  }
  const { ideas } = brainstormSchema.parse(brainstorm);
  const pageId = editor.getCurrentPageId();
  const notes = ideas.map((idea, index): TLShapePartial<TLNoteShape> => ({
    id: createShapeId(), type: "note", parentId: pageId, x: position.x, y: position.y,
    props: { color: colors[index % colors.length], font: "draw", size: "s", richText: toRichText(idea) },
  }));

  return insertCanvasShapes(editor, "brainstorm", notes, () => {
    // NoteShapeUtil measures wrapped text when the shape is created.
    const sizes = notes.map(({ id }) => {
      const bounds = editor.getShapePageBounds(id);
      if (!bounds) throw new Error("Could not measure note bounds.");
      return bounds;
    });
    const columnWidth = Math.max(...sizes.map(({ w }) => w)) + gap;
    let rowY = position.y;
    const placed = notes.map(({ id }, index) => {
      const column = index % columns;
      if (index > 0 && column === 0) {
        rowY += Math.max(...sizes.slice(index - columns, index).map(({ h }) => h)) + gap;
      }
      return { id, type: "note" as const, x: position.x + column * columnWidth, y: rowY };
    });
    editor.updateShapes(placed);
    if (placed.some(({ id, x, y }) => {
      const note = editor.getShape(id);
      return note?.x !== x || note?.y !== y;
    })) throw new Error("Incomplete note placement.");
  });
}
