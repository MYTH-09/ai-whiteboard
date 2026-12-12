"use client";

import type { Editor } from "tldraw";

import type { Point, PositionedFlowchart } from "./layout";
import { mapFlowchartShapes } from "./tldraw-shapes";

export function insertFlowchart(editor: Editor, graph: PositionedFlowchart, position: Point) {
  if (editor.getIsReadonly()) throw new Error("Cannot insert into a read-only canvas.");
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) {
    throw new Error("Invalid canvas insertion position.");
  }
  const { shapes, bindings } = mapFlowchartShapes(graph, position, editor.getCurrentPageId());
  if (!editor.canCreateShapes(shapes)) throw new Error("The flowchart exceeds the page shape limit.");

  const mark = editor.markHistoryStoppingPoint("insert flowchart");
  let failed = false;
  editor.run(() => {
    try {
      editor.createShapes(shapes);
      editor.createBindings(bindings);
      if (shapes.some(({ id }) => !editor.getShape(id)) ||
          bindings.some(({ id }) => !id || !editor.getBinding(id))) {
        throw new Error("Incomplete flowchart insertion.");
      }
    } catch {
      editor.bailToMark(mark);
      failed = true;
    }
  });
  if (failed) throw new Error("Could not insert the flowchart.");
  editor.markHistoryStoppingPoint("finish flowchart insertion");

  return shapes.map(({ id }) => id);
}
