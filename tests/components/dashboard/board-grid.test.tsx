// @vitest-environment jsdom

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/boards/board-actions-menu", () => ({
  BoardActionsMenu: ({ title }: { title: string }) => (
    <button type="button" aria-label={`Actions for ${title}`}>
      Actions
    </button>
  ),
}));

import { BoardGrid } from "@/components/dashboard/board-grid";

const boards = [
  {
    id: "550e8400-e29b-41d4-a716-446655440000",
    owner_id: "660e8400-e29b-41d4-a716-446655440000",
    title: "System architecture",
    created_at: "2026-12-12T10:00:00Z",
    updated_at: "2026-12-12T10:00:00Z",
  },
  {
    id: "770e8400-e29b-41d4-a716-446655440000",
    owner_id: "660e8400-e29b-41d4-a716-446655440000",
    title: "Brainstorming",
    created_at: "2026-12-12T11:00:00Z",
    updated_at: "2026-12-12T11:00:00Z",
  },
];

describe("BoardGrid", () => {
  it("renders all supplied boards", () => {
    render(<BoardGrid boards={boards} />);

    expect(screen.getByText("System architecture")).toBeInTheDocument();
    expect(screen.getByText("Brainstorming")).toBeInTheDocument();
  });

  it("creates a link for each board", () => {
    render(<BoardGrid boards={boards} />);

    const links = screen.getAllByRole("link");

    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute("href", `/boards/${boards[0].id}`);
    expect(links[1]).toHaveAttribute("href", `/boards/${boards[1].id}`);
  });

  it("renders a separate action button for each board", () => {
    render(<BoardGrid boards={boards} />);

    expect(
      screen.getByRole("button", {
        name: "Actions for System architecture",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: "Actions for Brainstorming",
      }),
    ).toBeInTheDocument();
  });

  it("does not nest action buttons inside links", () => {
    render(<BoardGrid boards={boards} />);

    for (const link of screen.getAllByRole("link")) {
      expect(within(link).queryByRole("button")).not.toBeInTheDocument();
    }
  });

  it("renders no board links for an empty array", () => {
    render(<BoardGrid boards={[]} />);

    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });
});
