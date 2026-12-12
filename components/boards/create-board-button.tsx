"use client";

import { useState } from "react";

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { BoardTitleDialog } from "./board-title-dialog";

export function CreateBoardButton({
  label = "New board",
}: {
  label?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        <Plus className="size-4" />
        {label}
      </Button>

      {open && (
        <BoardTitleDialog mode="create" open={open} onOpenChange={setOpen} />
      )}
    </>
  );
}
