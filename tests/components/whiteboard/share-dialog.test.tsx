// @vitest-environment jsdom

import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { ShareDialog } from "@/components/whiteboard/share-dialog";

const mocks = vi.hoisted(() => ({ list: vi.fn(), add: vi.fn(), update: vi.fn(), remove: vi.fn() }));
vi.mock("@/app/(editor)/boards/[boardId]/member-actions", () => ({
  listMembersAction: mocks.list, addMemberAction: mocks.add, updateMemberAction: mocks.update, removeMemberAction: mocks.remove,
}));

const boardId = "550e8400-e29b-41d4-a716-446655440000";
const owner = { email: "owner@example.test", role: "owner", userId: "owner" };
const viewer = { email: "viewer@example.test", role: "viewer", userId: "viewer" };

beforeEach(() => vi.resetAllMocks());

it("loads the private roster on open, validates input and refreshes after one successful submission", async () => {
  let resolveList: (value: unknown) => void = () => {};
  mocks.list.mockImplementationOnce(() => new Promise((resolve) => { resolveList = resolve; }))
    .mockResolvedValue({ ok: true, data: [owner, viewer] });
  let finishAdd: (value: unknown) => void = () => {};
  mocks.add.mockImplementation(() => new Promise((resolve) => { finishAdd = resolve; }));
  const user = userEvent.setup();
  render(<ShareDialog boardId={boardId} />);
  expect(mocks.list).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Share" }));
  expect(screen.getByText("Loading people with access…")).toBeInTheDocument();
  await act(async () => resolveList({ ok: true, data: [owner] }));
  expect(await screen.findByText(owner.email)).toBeInTheDocument();
  expect(screen.getByText("No members added yet.")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Add" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address.");
  expect(mocks.add).not.toHaveBeenCalled();
  await user.type(screen.getByRole("textbox", { name: "Registered email" }), "Viewer@example.test");
  await user.click(screen.getByRole("button", { name: "Add" }));
  expect(screen.getByRole("button", { name: "Working…" })).toBeDisabled();
  expect(mocks.add).toHaveBeenCalledExactlyOnceWith({ boardId, email: "viewer@example.test", role: "viewer" });
  await act(async () => finishAdd({ ok: true, data: null }));
  expect(await screen.findByText(viewer.email)).toBeInTheDocument();
  expect(screen.getByText("Access added.")).toBeInTheDocument();
});

it("shows a sanitized roster error and allows retry", async () => {
  mocks.list.mockResolvedValueOnce({ ok: false, message: "You cannot manage access to this board." })
    .mockResolvedValueOnce({ ok: true, data: [owner] });
  const user = userEvent.setup();
  render(<ShareDialog boardId={boardId} />);
  await user.click(screen.getByRole("button", { name: "Share" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("You cannot manage access to this board.");
  expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
  await user.click(screen.getByRole("button", { name: "Retry list" }));
  expect(await screen.findByText(owner.email)).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("button", { name: "Add" })).toBeEnabled());
});
