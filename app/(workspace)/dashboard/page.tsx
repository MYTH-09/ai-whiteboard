import { Suspense } from "react";

import type { Metadata } from "next";
import { io } from "next/cache";
import { redirect } from "next/navigation";

import { CreateBoardButton } from "@/components/boards/create-board-button";
import { BoardGrid } from "@/components/dashboard/board-grid";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { EmptyState } from "@/components/dashboard/empty-state";
import { signBoardThumbnails } from "@/lib/board-thumbnails/repository";
import { BoardError } from "@/lib/boards/errors";
import { listBoards } from "@/lib/boards/repository";

export const metadata: Metadata = {
  title: "My boards | AI Whiteboard",
  description: "Manage your whiteboard workspace.",
};

async function DashboardContent() {
  await io();

  let boards;

  try {
    boards = await listBoards();
  } catch (error) {
    if (error instanceof BoardError && error.code === "UNAUTHENTICATED") {
      redirect("/login");
    }

    throw error;
  }

  const thumbnails = await signBoardThumbnails(boards);

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight">My boards</h1>

          <p className="text-sm text-muted-foreground">
            Your visual workspace.
          </p>
        </div>

        {boards.length > 0 && <CreateBoardButton />}
      </div>

      {boards.length === 0 ? (
        <EmptyState action={<CreateBoardButton label="Create board" />} />
      ) : (
        <BoardGrid boards={boards.map((board) => ({
          id: board.id,
          title: board.title,
          updated_at: board.updated_at,
          thumbnailUrl: board.thumbnail_path ? thumbnails.get(board.thumbnail_path)?.light : undefined,
          darkThumbnailUrl: board.thumbnail_path ? thumbnails.get(board.thumbnail_path)?.dark : undefined,
        }))} />
      )}
    </section>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
