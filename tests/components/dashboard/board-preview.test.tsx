// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

const theme = vi.hoisted(() => ({ resolvedTheme: "light" }));
vi.mock("next-themes", () => ({ useTheme: () => theme }));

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


it("uses the resolved dark variant and falls back to the existing light preview", () => {
  const props = { title: "Themed board", url: "/light.webp", darkUrl: "/dark.webp" };
  const { rerender } = render(<BoardPreview {...props} />);
  expect(screen.getByRole("img")).toHaveAttribute("src", "/light.webp");
  theme.resolvedTheme = "dark";
  rerender(<BoardPreview {...props} />);
  expect(screen.getByRole("img")).toHaveAttribute("src", "/dark.webp");
  fireEvent.error(screen.getByRole("img"));
  expect(screen.getByRole("img")).toHaveAttribute("src", "/light.webp");
  theme.resolvedTheme = "light";
});
