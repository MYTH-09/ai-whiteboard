"use client";

import dynamic from "next/dynamic";
import { useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import type { Editor } from "tldraw";

import type { Collaborator } from "@/lib/collaboration/identity";
import type { BoardRole } from "@/lib/boards/permissions";
import { Button } from "@/components/ui/button";
import { RegisterAssistantEditor } from "./ai/editor-context";
import { EditorHeader } from "./editor-header";

const AssistantPanel = dynamic(() => import("./ai/assistant-panel").then((module) => module.AssistantPanel), {
  ssr: false,
});

const CollaboratorControl = dynamic(() => import("./collaborator-control").then((module) => module.CollaboratorControl), {
  ssr: false,
});

const desktopQuery = "(min-width: 768px)";
function subscribeDesktop(callback: () => void) {
  const media = window.matchMedia?.(desktopQuery);
  if (!media) return () => {};
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
const isDesktop = () => window.matchMedia?.(desktopQuery)?.matches ?? false;
const serverDesktop = () => false;

type EditorShellProps = {
  boardId: string;
  title: string;
  children: ReactNode;
  role?: BoardRole;
  collaborator?: Collaborator;
};

export function EditorShell({ boardId, title, children, role = "owner", collaborator }: EditorShellProps) {
  const [editor, setEditor] = useState<Editor | null>(null);
  const desktop = useSyncExternalStore(subscribeDesktop, isDesktop, serverDesktop);
  const viewport = desktop ? "desktop" : "mobile";
  const [preferences, setPreferences] = useState<{ board: string; desktop?: boolean; mobile?: boolean }>();
  const override = preferences?.board === boardId ? preferences[viewport] : undefined;
  const open = override ?? desktop;
  function setOpen(value: boolean) {
    setPreferences((previous) => ({ ...(previous?.board === boardId ? previous : {}), board: boardId, [viewport]: value }));
  }
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  return (
    <RegisterAssistantEditor.Provider value={setEditor}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <EditorHeader boardId={boardId} title={title} role={role} collaborators={collaborator && <CollaboratorControl editor={editor} self={collaborator} />} assistant={
          <Button
            ref={trigger}
            variant="outline"
            aria-label="AI Assistant"
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            onClick={() => setOpen(!open)}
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
          {(desktop || preferences?.board === boardId) && (
            <AssistantPanel
              key={boardId}
              id={id}
              boardId={boardId}
              title={title}
              editor={editor}
              role={role}
              open={open}
              mobile={!desktop}
              focusOnOpen={override === true}
              trigger={trigger}
              onClose={() => setOpen(false)}
            />
          )}
        </div>
      </div>
    </RegisterAssistantEditor.Provider>
  );
}
