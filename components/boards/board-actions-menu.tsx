"use client";

import { useState } from "react";

import { Ellipsis, Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { BoardTitleDialog } from "./board-title-dialog";
import { DeleteBoardDialog } from "./delete-board-dialog";

type BoardActionsMenuProps = {
  boardId: string;
  title: string;
};

export function BoardActionsMenu({ boardId, title }: BoardActionsMenuProps) {
  const [activeDialog, setActiveDialog] = useState<"rename" | "delete" | null>(
    null,
  );

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8"
              aria-label={`Actions for ${title}`}
            />
          }
        >
          <Ellipsis className="size-4" />
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-40">
          <DropdownMenuItem onClick={() => setActiveDialog("rename")}>
            <Pencil className="size-4" />
            Rename
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            onClick={() => setActiveDialog("delete")}
          >
            <Trash2 className="size-4 text-destructive" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {activeDialog === "rename" && (
        <BoardTitleDialog
          mode="rename"
          boardId={boardId}
          initialTitle={title}
          open
          onOpenChange={(open) => {
            if (!open) {
              setActiveDialog(null);
            }
          }}
        />
      )}

      {activeDialog === "delete" && (
        <DeleteBoardDialog
          boardId={boardId}
          title={title}
          open
          onOpenChange={(open) => {
            if (!open) {
              setActiveDialog(null);
            }
          }}
        />
      )}
    </>
  );
}
