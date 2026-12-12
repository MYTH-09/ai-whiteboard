"use client";

import type { Editor, TLShapePartial } from "tldraw";

export function insertCanvasShapes(
  editor: Editor,
  name: string,
  shapes: TLShapePartial[],
  finish: () => void,
) {
  if (editor.getIsReadonly()) throw new Error("Cannot insert into a read-only canvas.");
  if (!editor.canCreateShapes(shapes)) throw new Error(`The ${name} exceeds the page shape limit.`);

  const mark = editor.markHistoryStoppingPoint(`insert ${name}`);
  let failed = false;
  editor.run(() => {
    try {
      editor.createShapes(shapes);
      if (shapes.some(({ id }) => !editor.getShape(id))) throw new Error("Incomplete shape insertion.");
      finish();
    } catch {
      editor.bailToMark(mark);
      failed = true;
    }
  });
  if (failed) throw new Error(`Could not insert the ${name}.`);
  editor.markHistoryStoppingPoint(`finish ${name} insertion`);
  return shapes.map(({ id }) => id);
}
