"use client";

import type { Collaborator } from "@/lib/collaboration/identity";

import dynamic from "next/dynamic";

const BoardCanvasClient = dynamic(
  () =>
    import("./board-canvas-client").then((module) => module.BoardCanvasClient),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        className="grid size-full place-items-center text-sm text-muted-foreground"
      >
        Loading canvas…
      </div>
    ),
  },
);

type BoardCanvasProps = {
  boardId: string;
  readOnly?: boolean;
  collaborator?: Collaborator;
};

export function BoardCanvas({ boardId, readOnly, collaborator }: BoardCanvasProps) {
  return <BoardCanvasClient key={boardId} boardId={boardId} readOnly={readOnly} collaborator={collaborator} />;
}
