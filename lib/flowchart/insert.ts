"use client";

import type { Editor } from "tldraw";

import { insertCanvasShapes } from "@/lib/canvas/insert-shapes";
import type { Point, PositionedFlowchart } from "./layout";
import { mapFlowchartShapes } from "./tldraw-shapes";

export function insertFlowchart(editor: Editor, graph: PositionedFlowchart, position: Point) {
  if (editor.getIsReadonly()) throw new Error("Cannot insert into a read-only canvas.");
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) {
    throw new Error("Invalid canvas insertion position.");
  }
  const { shapes, bindings } = mapFlowchartShapes(graph, position, editor.getCurrentPageId());
  return insertCanvasShapes(editor, "flowchart", shapes, () => {
    editor.createBindings(bindings);
    if (bindings.some(({ id }) => !id || !editor.getBinding(id))) {
      throw new Error("Incomplete flowchart bindings.");
    }
  });
}
