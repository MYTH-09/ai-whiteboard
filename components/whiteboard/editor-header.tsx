import type { BoardRole } from "@/lib/boards/permissions";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { ThemeToggle } from "@/components/ui/theme-toggle";
import { EditorBoardTitle } from "./editor-board-title";
import { ShareDialog } from "./share-dialog";

type EditorHeaderProps = {
  boardId: string;
  title: string;
  assistant?: ReactNode;
  collaborators?: ReactNode;
  role?: BoardRole;
};

export function EditorHeader({ boardId, title, assistant, collaborators, role = "owner" }: EditorHeaderProps) {
  return (
    <header className="relative z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card px-3 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Link
          href="/dashboard"
          aria-label="Back to dashboard"
          title="Back to dashboard"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
        </Link>

        <div className="h-6 w-px shrink-0 bg-border" aria-hidden="true" />

        <div className="min-w-0">
          {role === "owner" ? <EditorBoardTitle boardId={boardId} title={title} /> :
            <h1 className="truncate text-sm font-medium">{title}</h1>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {assistant}
        {collaborators}
        {role === "owner" && <ShareDialog key={boardId} boardId={boardId} />}
        <ThemeToggle />
      </div>
    </header>
  );
}
