import { Box, type Editor } from "tldraw";
import { insertBrainstorm } from "@/lib/brainstorm/insert";
import { insertFlowchart } from "@/lib/flowchart/insert";
import type { AssistantResult } from "./request";

export function isCanvasOnline(editor: Editor) {
  return editor.store.props.collaboration?.status?.get() === "online";
}

export function insertAssistantResult(editor: Editor, result: Exclude<AssistantResult, { mode: "summary" }>) {
  const viewport = editor.getViewportPageBounds();
  const existing = editor.getCurrentPageBounds();
  const space = 48;
  const center = result.mode === "flowchart"
    ? { x: viewport.center.x - result.value.bounds.width / 2, y: viewport.center.y - result.value.bounds.height / 2 }
    : { x: viewport.x + space, y: viewport.y + space };
  const occupied = existing && (result.mode === "brainstorm" || existing.collides(
    new Box(center.x - space, center.y - space, result.value.bounds.width + 2 * space, result.value.bounds.height + 2 * space),
  ));
  const position = occupied ? { x: existing.maxX + space, y: viewport.y + space } : center;
  const ids = result.mode === "flowchart"
    ? insertFlowchart(editor, result.value, position)
    : insertBrainstorm(editor, result.value, position);
  try {
    const bounds = ids.flatMap((id) => {
      const box = editor.getShapePageBounds(id);
      return box ? [box] : [];
    });
    if (bounds.length) {
      editor.zoomToBounds(Box.Common(bounds), { targetZoom: editor.getZoomLevel(), animation: { duration: 240 } });
    }
  } catch {
    // The insertion already succeeded. A camera failure must not invite a duplicate.
  }
}
