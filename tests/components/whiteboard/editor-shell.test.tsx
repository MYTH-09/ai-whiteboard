// @vitest-environment jsdom

import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/whiteboard/editor-header", () => ({
  EditorHeader: ({ title }: { title: string }) => <header>{title}</header>,
}));

import { EditorShell } from "@/components/whiteboard/editor-shell";

const board = {
  boardId: "550e8400-e29b-41d4-a716-446655440000",
  title: "My board",
};

describe("EditorShell", () => {
  it("renders the editor header", () => {
    render(
      <EditorShell {...board}>
        <div>Canvas content</div>
      </EditorShell>,
    );

    expect(screen.getByRole("banner")).toHaveTextContent("My board");
  });

  it("renders children inside the canvas region", () => {
    render(
      <EditorShell {...board}>
        <div>Canvas content</div>
      </EditorShell>,
    );

    const canvas = screen.getByRole("region", {
      name: "Whiteboard canvas",
    });

    expect(within(canvas).getByText("Canvas content")).toBeInTheDocument();
    expect(screen.getByText(/canvas changes are temporary/i)).toBeVisible();
  });
});
