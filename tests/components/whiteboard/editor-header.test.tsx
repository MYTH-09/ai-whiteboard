// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(editor)/boards/[boardId]/member-actions", () => ({}));

vi.mock("@/components/ui/theme-toggle", () => ({
  ThemeToggle: () => <button type="button">Change appearance</button>,
}));

vi.mock("@/components/whiteboard/editor-board-title", () => ({
  EditorBoardTitle: ({ title }: { title: string }) => <span>{title}</span>,
}));

import { EditorHeader } from "@/components/whiteboard/editor-header";

const board = {
  boardId: "550e8400-e29b-41d4-a716-446655440000",
  title: "System architecture",
};

describe("EditorHeader", () => {
  it("renders the board title", () => {
    render(<EditorHeader {...board} />);

    expect(screen.getByText(board.title)).toBeInTheDocument();
  });

  it("provides navigation to the dashboard", () => {
    render(<EditorHeader {...board} />);

    expect(
      screen.getByRole("link", {
        name: "Back to dashboard",
      }),
    ).toHaveAttribute("href", "/dashboard");
  });

  it("renders the appearance control", () => {
    render(<EditorHeader {...board} />);

    expect(
      screen.getByRole("button", {
        name: "Change appearance",
      }),
    ).toBeInTheDocument();
  });
});
