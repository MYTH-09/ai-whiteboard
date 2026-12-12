// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";

vi.mock("next/dynamic", () => ({
  default: () =>
    function TestCanvas({ readOnly }: { readOnly?: boolean }) {
      const [hasContent, setHasContent] = useState(false);
      return (
        <button disabled={readOnly} onClick={() => setHasContent(true)}>
          {hasContent ? "Canvas has content" : "Empty canvas"}
        </button>
      );
    },
}));

import { BoardCanvas } from "@/components/whiteboard/board-canvas";

it("keeps a mounted document for the same board and resets it on board switches", () => {
  const { rerender } = render(<BoardCanvas boardId="first" />);
  fireEvent.click(screen.getByRole("button", { name: "Empty canvas" }));

  rerender(<BoardCanvas boardId="first" readOnly />);
  expect(screen.getByRole("button", { name: "Canvas has content" })).toBeDisabled();

  rerender(<BoardCanvas boardId="second" />);
  expect(screen.getByRole("button", { name: "Empty canvas" })).toBeEnabled();
});
