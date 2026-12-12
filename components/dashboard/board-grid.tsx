import { BoardActionsMenu } from "@/components/boards/board-actions-menu";
import type { BoardRole } from "@/lib/boards/permissions";
import type { Board } from "@/lib/boards/types";
import { BoardCard } from "./board-card";

type DashboardBoard = Pick<Board, "id" | "title" | "updated_at"> & {
  role?: BoardRole;
  thumbnailUrl?: string;
  darkThumbnailUrl?: string;
};

export function BoardGrid({ boards }: { boards: DashboardBoard[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {boards.map((board) => (
        <BoardCard
          key={board.id}
          id={board.id}
          title={board.title}
          updatedAt={board.updated_at}
          thumbnailUrl={board.thumbnailUrl}
          darkThumbnailUrl={board.darkThumbnailUrl}
          role={board.role === "editor" || board.role === "viewer" ? board.role : undefined}
          actions={!board.role || board.role === "owner" ? <BoardActionsMenu boardId={board.id} title={board.title} /> : undefined}
        />
      ))}
    </div>
  );
}
