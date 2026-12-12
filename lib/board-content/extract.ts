"use client";

import { renderPlaintextFromRichText, type Editor, type TLShapeId } from "tldraw";
import { parseBoardContent, type BoardContent } from "./schema";

export function extractBoardContent(editor: Editor, title: string): BoardContent {
  const shapes = editor.getCurrentPageShapesSorted();
  const elements = new Map<TLShapeId, BoardContent["elements"][number]>();
  const connections: Array<{ source: TLShapeId; target: TLShapeId; label?: string }> = [];

  for (const shape of shapes) {
    if (shape.type === "note" || shape.type === "text" || shape.type === "geo" || shape.type === "frame") {
      const text = shape.type === "frame" ? shape.props.name : renderPlaintextFromRichText(editor, shape.props.richText);
      elements.set(shape.id, { id: "", type: shape.type, text: text.trim() });
    }
  }

  for (const shape of shapes) {
    if (shape.type !== "arrow") continue;
    const label = renderPlaintextFromRichText(editor, shape.props.richText).trim();
    const bindings = editor.getBindingsFromShape(shape.id, "arrow");
    const source = bindings.find(({ props }) => props.terminal === "start")?.toId;
    const target = bindings.find(({ props }) => props.terminal === "end")?.toId;
    if (source && target && elements.has(source) && elements.has(target)) {
      connections.push({ source, target, ...(label ? { label } : {}) });
    } else if (label) {
      elements.set(shape.id, { id: "", type: "arrow", text: label });
    }
  }

  const linked = new Set(connections.flatMap(({ source, target }) => [source, target]));
  const ids = new Map<TLShapeId, string>();
  const relevant = shapes.flatMap(({ id }) => {
    const item = elements.get(id);
    if (!item || (!item.text && !linked.has(id))) return [];
    const compactId = `e${ids.size + 1}`;
    ids.set(id, compactId);
    return [{ ...item, id: compactId }];
  });

  return parseBoardContent({
    title,
    elements: relevant,
    relationships: connections.map(({ source, target, ...rest }) => ({
      source: ids.get(source), target: ids.get(target), ...rest,
    })),
  });
}
