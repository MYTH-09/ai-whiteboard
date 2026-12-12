"use client";

import { useEffect } from "react";
import { Box, react, useEditor, type Editor } from "tldraw";

import { createThumbnailScheduler } from "@/lib/board-thumbnails/scheduler";

function firstPageContent(editor: Editor) {
  const page = editor.getPages()[0];
  const ids = page ? [...editor.getPageShapeIds(page.id)] : [];
  const records = ids.flatMap((id) => [
    editor.getShape(id),
    ...editor.getBindingsFromShape(id, "arrow"),
  ]);
  return { ids, records };
}

async function renderThumbnail(editor: Editor, ids: ReturnType<typeof firstPageContent>["ids"]) {
  const boxes = ids.flatMap((id) => {
    const bounds = editor.getShapePageBounds(id);
    return bounds ? [bounds] : [];
  });
  if (boxes.length === 0) throw new Error("Thumbnail bounds are unavailable.");
  const bounds = Box.Common(boxes);
  const padding = 16;
  const options = {
    bounds,
    background: true,
    padding,
    pixelRatio: 1,
    scale: Math.min(640 / (bounds.w + padding * 2), 360 / (bounds.h + padding * 2)),
  };
  const pair = async (format: "webp" | "png") => {
    const light = await editor.toImage(ids, { ...options, format, darkMode: false, quality: 0.76 });
    const dark = await editor.toImage(ids, { ...options, format, darkMode: true, quality: 0.76 });
    return { light: light.blob, dark: dark.blob };
  };
  let images = await pair("webp").catch(() => null);
  if (images?.light.type !== "image/webp" || images.dark.type !== "image/webp") {
    images = await pair("png");
  }
  const form = new FormData();
  form.set("light", images.light);
  form.set("dark", images.dark);
  return form;
}

export function BoardThumbnail({ boardId }: { boardId: string }) {
  const editor = useEditor();

  useEffect(() => {
    if (editor.getIsReadonly()) return;

    const endpoint = `/api/boards/${boardId}/thumbnail`;
    let content = firstPageContent(editor);
    const scheduler = createThumbnailScheduler(async ({ signal, isCurrent, beginWrite }) => {
      if (editor.getEditingShapeId()) {
        scheduler.changed();
        return;
      }
      const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
      const versionResponse = await fetch(endpoint, { cache: "no-store", signal: requestSignal });
      if (!versionResponse.ok || !isCurrent()) return;
      const { version } = await versionResponse.json() as { version: string | null };
      if (!isCurrent() || editor.getIsReadonly()) return;

      if (editor.getEditingShapeId()) {
        scheduler.changed();
        return;
      }
      const { ids } = firstPageContent(editor);
      const image = ids.length > 0 ? await renderThumbnail(editor, ids) : null;
      if (requestSignal.aborted || !beginWrite()) return;
      const response = await fetch(endpoint, {
        method: image ? "PUT" : "DELETE",
        headers: {
          "x-thumbnail-version": version ?? "none",
        },
        body: image,
        signal: requestSignal,
      });
      // Another editor won the compare-and-swap. Re-export the latest document after the throttle.
      if (response.status === 409 && !signal.aborted) scheduler.changed();
    });
    const unlisten = editor.store.listen(() => {
      const next = firstPageContent(editor);
      const changed = content.records.length !== next.records.length ||
        content.records.some((record, index) => record !== next.records[index]);
      content = next;
      if (changed) scheduler.changed();
    }, { scope: "document" });

    const stopConnection = react("thumbnail connection", () => {
      scheduler.setOnline(editor.store.props.collaboration?.status?.get() === "online");
    });

    return () => {
      unlisten();
      stopConnection();
      scheduler.dispose();
    };
  }, [boardId, editor]);

  return null;
}
