"use client";

import "tldraw/tldraw.css";

import { useLayoutEffect } from "react";
import { useTheme } from "next-themes";
import { Tldraw, useEditor, type TLStore } from "tldraw";

import { canvasUiOverrides, configureCanvasContent } from "./canvas-policy";
import { useBoardDocument } from "./use-board-document";

function CanvasPreferences({ readOnly }: { readOnly: boolean }) {
  const editor = useEditor();
  const { resolvedTheme } = useTheme();

  useLayoutEffect(() => {
    if (resolvedTheme === "light" || resolvedTheme === "dark") {
      editor.setColorMode(resolvedTheme);
    }
  }, [editor, resolvedTheme]);

  useLayoutEffect(() => {
    if (editor.getIsReadonly() === readOnly) return;
    editor.cancel();
    editor.setCurrentTool("select");
    editor.updateInstanceState({ isReadonly: readOnly });
  }, [editor, readOnly]);

  return null;
}

function CanvasError() {
  return (
    <div
      role="alert"
      className="grid size-full content-center justify-items-center gap-2 bg-background p-6 text-center"
    >
      <p className="font-medium text-foreground">The canvas couldn’t load.</p>
      <p className="text-sm text-muted-foreground">
        Reload the page or return to the dashboard.
      </p>
    </div>
  );
}

const canvasComponents = { ErrorFallback: CanvasError };

function BoardCanvasEditor({
  store,
  readOnly,
}: {
  store: TLStore;
  readOnly: boolean;
}) {
  return (
    <Tldraw
      store={store}
      components={canvasComponents}
      overrides={canvasUiOverrides}
      onMount={configureCanvasContent}
    >
      <CanvasPreferences readOnly={readOnly} />
    </Tldraw>
  );
}

export function BoardCanvasClient({ readOnly = false }: { readOnly?: boolean }) {
  const store = useBoardDocument();
  return <BoardCanvasEditor store={store} readOnly={readOnly} />;
}
