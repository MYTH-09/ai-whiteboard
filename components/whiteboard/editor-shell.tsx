"use client";

import dynamic from "next/dynamic";
import { useId, useRef, useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import type { Editor } from "tldraw";

import { Button } from "@/components/ui/button";
import { RegisterAssistantEditor } from "./ai/editor-context";
import { EditorHeader } from "./editor-header";

const AssistantPanel = dynamic(() => import("./ai/assistant-panel").then((module) => module.AssistantPanel), {
  ssr: false,
});

type EditorShellProps = {
  boardId: string;
  title: string;
  children: ReactNode;
};

export function EditorShell({ boardId, title, children }: EditorShellProps) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  return (
    <RegisterAssistantEditor.Provider value={setEditor}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <EditorHeader boardId={boardId} title={title} assistant={
          <Button
            ref={trigger}
            variant="outline"
            aria-label="AI Assistant"
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            onClick={() => { setLoaded(true); setOpen(!open); }}
            className="px-2 text-violet-700 dark:text-violet-300 sm:px-2.5"
          >
            <Sparkles aria-hidden="true" />
            <span className="hidden sm:inline">AI Assistant</span>
          </Button>
        } />
        <div className="flex min-h-0 flex-1">
          <section
            aria-label="Whiteboard canvas"
            className="relative isolate min-h-0 min-w-0 flex-1 overflow-hidden"
          >
            {children}
          </section>
          {loaded && (
            <AssistantPanel
              key={boardId}
              id={id}
              boardId={boardId}
              title={title}
              editor={editor}
              open={open}
              trigger={trigger}
              onClose={() => setOpen(false)}
            />
          )}
        </div>
      </div>
    </RegisterAssistantEditor.Provider>
  );
}
