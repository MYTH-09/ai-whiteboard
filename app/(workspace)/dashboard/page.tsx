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

  const cards = boards.map((board) => ({
    id: board.id,
    title: board.title,
    role: board.role,
    updated_at: board.updated_at,
    thumbnailUrl: board.thumbnail_path ? thumbnails.get(board.thumbnail_path)?.light : undefined,
    darkThumbnailUrl: board.thumbnail_path ? thumbnails.get(board.thumbnail_path)?.dark : undefined,
  }));
  const owned = cards.filter(({ role }) => role === "owner");
  const shared = cards.filter(({ role }) => role !== "owner");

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
        <div className="space-y-8">
          <section aria-labelledby="owned-boards" className="space-y-3">
            <h2 id="owned-boards" className="text-lg font-semibold">Owned by you</h2>
            {owned.length ? <BoardGrid boards={owned} /> :
              <p className="text-sm text-muted-foreground">You haven’t created any boards yet.</p>}
          </section>
          <section aria-labelledby="shared-boards" className="space-y-3">
            <h2 id="shared-boards" className="text-lg font-semibold">Shared with you</h2>
            {shared.length ? <BoardGrid boards={shared} /> :
              <p className="text-sm text-muted-foreground">No boards have been shared with you yet.</p>}
          </section>
        </div>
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
