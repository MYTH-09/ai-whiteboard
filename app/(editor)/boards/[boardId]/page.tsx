import { collaboratorColor } from "@/lib/collaboration/identity";
import { Suspense } from "react";

import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound, redirect } from "next/navigation";

import { BoardCanvas } from "@/components/whiteboard/board-canvas";
import { EditorShell } from "@/components/whiteboard/editor-shell";
import { EditorSkeleton } from "@/components/whiteboard/editor-skeleton";
import { BoardError } from "@/lib/boards/errors";
import { getBoard } from "@/lib/boards/repository";
import { boardIdSchema } from "@/lib/boards/validation";

export const metadata: Metadata = {
  title: "Board | AI Whiteboard",
  description: "Your visual workspace.",
  robots: {
    index: false,
    follow: false,
  },
};

type BoardPageProps = {
  params: Promise<{
    boardId: string;
  }>;
};

async function BoardContent({ params }: BoardPageProps) {
  await io();

  const { boardId } = await params;

  const validation = boardIdSchema.safeParse(boardId);

  if (!validation.success) {
    notFound();
  }

  let access;

  try {
    access = await getBoard(validation.data);
  } catch (error) {
    if (error instanceof BoardError) {
      if (error.code === "UNAUTHENTICATED") {
        redirect("/login");
      }

      if (error.code === "NOT_FOUND" || error.code === "INVALID_INPUT") {
        notFound();
      }
    }

    throw error;
  }

  const { board, role, userId, name } = access;
  const collaborator = { userId, name, role, color: collaboratorColor(userId) };
  return (
    <EditorShell boardId={board.id} title={board.title} role={role} collaborator={collaborator}>
      <BoardCanvas boardId={board.id} collaborator={collaborator} />
    </EditorShell>
  );
}

export default function BoardPage({ params }: BoardPageProps) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <BoardContent params={params} />
    </Suspense>
  );
}
