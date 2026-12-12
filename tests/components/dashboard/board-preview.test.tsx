// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";

import { BoardPreview } from "@/components/dashboard/board-preview";

it("falls back for missing or expired images and tries a newly signed preview", () => {
  const { rerender } = render(<BoardPreview title="Test board" />);
  expect(screen.getByText("No preview")).toBeVisible();

  rerender(<BoardPreview title="Test board" url="/preview?expired" />);
  fireEvent.error(screen.getByRole("img", { name: "Preview of Test board" }));
  expect(screen.getByText("No preview")).toBeVisible();

  rerender(<BoardPreview title="Test board" url="/preview?fresh" />);
  expect(screen.getByRole("img", { name: "Preview of Test board" })).toHaveAttribute("src", "/preview?fresh");
});
