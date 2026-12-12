import { BoardActionsMenu } from "@/components/boards/board-actions-menu";
import type { Board } from "@/lib/boards/types";
import { BoardCard } from "./board-card";

export function BoardGrid({ boards }: { boards: Board[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {boards.map((board) => (
        <BoardCard
          key={board.id}
          id={board.id}
          title={board.title}
          updatedAt={board.updated_at}
          actions={<BoardActionsMenu boardId={board.id} title={board.title} />}
        />
      ))}
    </div>
  );
}
