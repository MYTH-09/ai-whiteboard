import type { ReactNode } from "react";

import { EditorHeader } from "./editor-header";

type EditorShellProps = {
  boardId: string;
  title: string;
  children: ReactNode;
};

export function EditorShell({ boardId, title, children }: EditorShellProps) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <EditorHeader boardId={boardId} title={title} />

      <section
        aria-label="Whiteboard canvas"
        className="relative min-h-0 min-w-0 flex-1 overflow-hidden"
      >
        {children}
      </section>

      <footer className="shrink-0 border-t bg-card px-3 py-1 text-xs text-muted-foreground sm:px-4">
        Canvas changes are temporary and aren’t saved yet.
      </footer>
    </div>
  );
}
