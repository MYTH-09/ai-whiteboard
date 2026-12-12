// @vitest-environment jsdom

import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/whiteboard/editor-header", () => ({
  EditorHeader: ({ title, assistant }: { title: string; assistant: ReactNode }) => <header>{title}{assistant}</header>,
}));

vi.mock("next/dynamic", () => ({
  default: () => function Panel({ open }: { open: boolean }) {
    return open ? <aside>Assistant panel</aside> : null;
  },
}));

afterEach(() => vi.unstubAllGlobals());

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
  });
  it.each([true, false])("uses the desktop default (%s) and preserves the canvas across toggles", (desktop) => {
    vi.stubGlobal("matchMedia", () => ({
      matches: desktop, addEventListener: () => {}, removeEventListener: () => {},
    }));
    render(<EditorShell {...board}><div>Stable canvas</div></EditorShell>);
    const trigger = screen.getByRole("button", { name: "AI Assistant" });
    const canvas = screen.getByText("Stable canvas");
    expect(trigger).toHaveAttribute("aria-expanded", String(desktop));
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", String(!desktop));
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", String(desktop));
    expect(screen.getByText("Stable canvas")).toBe(canvas);
  });

});
