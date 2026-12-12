// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/boards/board-title-dialog", () => ({
  BoardTitleDialog: ({
    mode,
    boardId,
    initialTitle,
    open,
    onOpenChange,
  }: {
    mode: string;
    boardId: string;
    initialTitle: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
  }) =>
    open ? (
      <div role="dialog" aria-label="Rename board">
        <span>{mode}</span>
        <span>{boardId}</span>
        <span>{initialTitle}</span>
        <button type="button" onClick={() => onOpenChange(false)}>
          Cancel
        </button>
      </div>
    ) : null,
}));

import { EditorBoardTitle } from "@/components/whiteboard/editor-board-title";

const board = {
  boardId: "550e8400-e29b-41d4-a716-446655440000",
  title: "System architecture",
};

describe("EditorBoardTitle", () => {
  it("displays the current board title", () => {
    render(<EditorBoardTitle {...board} />);

    expect(
      screen.getByRole("button", {
        name: `Rename board ${board.title}`,
      }),
    ).toBeInTheDocument();
  });

  it("does not initially render the dialog", () => {
    render(<EditorBoardTitle {...board} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the rename dialog with the board information", async () => {
    const user = userEvent.setup();

    render(<EditorBoardTitle {...board} />);

    await user.click(
      screen.getByRole("button", {
        name: `Rename board ${board.title}`,
      }),
    );

    const dialog = screen.getByRole("dialog", {
      name: "Rename board",
    });

    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent(board.boardId);
    expect(dialog).toHaveTextContent(board.title);
    expect(dialog).toHaveTextContent("rename");
  });

  it("closes the dialog when cancelled", async () => {
    const user = userEvent.setup();

    render(<EditorBoardTitle {...board} />);

    await user.click(
      screen.getByRole("button", {
        name: `Rename board ${board.title}`,
      }),
    );

    await user.click(
      screen.getByRole("button", {
        name: "Cancel",
      }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
