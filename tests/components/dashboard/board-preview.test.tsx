// @vitest-environment jsdom

import { act, fireEvent, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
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

it("hydrates the server preview before applying the browser's dark theme", async () => {
  const preview = <BoardPreview title="Themed board" url="/light.webp" darkUrl="/dark.webp" />;
  const container = document.createElement("div");
  container.innerHTML = renderToString(preview);
  expect(container.querySelector("img")).toHaveAttribute("src", "/light.webp");

  theme.resolvedTheme = "dark";
  const report = vi.spyOn(console, "error").mockImplementation(() => {});
  let root: ReturnType<typeof hydrateRoot> | undefined;
  try {
    await act(async () => { root = hydrateRoot(container, preview); });
    expect(report).not.toHaveBeenCalled();
    expect(container.querySelector("img")).toHaveAttribute("src", "/dark.webp");
  } finally {
    if (root) await act(async () => root?.unmount());
    report.mockRestore();
    theme.resolvedTheme = "light";
  }
});
