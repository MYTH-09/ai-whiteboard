// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import BoardNotFound from "@/app/(editor)/boards/[boardId]/not-found";

describe("BoardNotFound", () => {
  it("renders the not-found heading", () => {
    render(<BoardNotFound />);

    expect(
      screen.getByRole("heading", {
        name: "Board not found",
      }),
    ).toBeInTheDocument();
  });

  it("provides a generic explanation", () => {
    render(<BoardNotFound />);

    expect(
      screen.getByText(/may not have permission to access it/i),
    ).toBeInTheDocument();
  });

  it("provides a link back to the dashboard", () => {
    render(<BoardNotFound />);

    expect(
      screen.getByRole("link", {
        name: "Back to dashboard",
      }),
    ).toHaveAttribute("href", "/dashboard");
  });
});
