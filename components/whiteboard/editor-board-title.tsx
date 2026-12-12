"use client";

import { useState } from "react";

import { Pencil } from "lucide-react";

import { BoardTitleDialog } from "@/components/boards/board-title-dialog";
import { Button } from "@/components/ui/button";

type EditorBoardTitleProps = {
  boardId: string;
  title: string;
};

export function EditorBoardTitle({ boardId, title }: EditorBoardTitleProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="min-w-0 max-w-full justify-start gap-2 px-2"
        aria-label={`Rename board ${title}`}
        onClick={() => setOpen(true)}
      >
        <span className="truncate text-sm font-medium">{title}</span>

        <Pencil
          className="size-3 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      </Button>

      {open && (
        <BoardTitleDialog
          mode="rename"
          boardId={boardId}
          initialTitle={title}
          open={open}
          onOpenChange={setOpen}
        />
      )}
    </>
  );
}
