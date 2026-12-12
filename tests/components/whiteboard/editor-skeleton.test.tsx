// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EditorSkeleton } from "@/components/whiteboard/editor-skeleton";

describe("EditorSkeleton", () => {
  it("exposes an accessible loading status", () => {
    render(<EditorSkeleton />);

    expect(
      screen.getByRole("status", {
        name: "Loading whiteboard",
      }),
    ).toBeInTheDocument();
  });

  it("provides screen reader loading text", () => {
    render(<EditorSkeleton />);

    expect(screen.getByText("Loading your whiteboard...")).toBeInTheDocument();
  });
});
