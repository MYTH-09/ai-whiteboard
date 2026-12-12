// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createRef } from "react";
import type { Editor } from "tldraw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(), extract: vi.fn(), online: vi.fn(),
}));
vi.mock("@/components/whiteboard/ai/insert-result", () => ({
  insertAssistantResult: mocks.insert, isCanvasOnline: mocks.online,
}));
vi.mock("@/lib/board-content/extract", () => ({ extractBoardContent: mocks.extract }));
import { AssistantPanel } from "@/components/whiteboard/ai/assistant-panel";

const boardId = "550e8400-e29b-41d4-a716-446655440000";
const props = { boardId, title: "Fixture", id: "test-assistant", open: true, trigger: createRef<HTMLButtonElement>(), onClose: () => {} };
const graph = { title: "Approval", nodes: [{ id: "start", type: "start", label: "Review" }], edges: [] };
const brainstorm = { title: "Ideas", ideas: ["One idea", "Two ideas", "Three ideas"] };
const summary = { overview: "Plans", keyPoints: ["Discuss"], actionItems: [] };
const fetchMock = vi.fn();
const button = (name: string) => screen.getByRole("button", { name });
const respond = (body: object, status = 200) => Response.json(body, { status });
const editor = (readOnly = false) => ({
  getCurrentPageId: () => "page:fixture", getIsReadonly: () => readOnly,
}) as unknown as Editor;

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  mocks.online.mockReturnValue(true);
});
afterEach(() => vi.unstubAllGlobals());

it("validates prompts, prevents duplicate generation and requires explicit insertion", async () => {
  let finish!: (response: Response) => void;
  fetchMock.mockReturnValue(new Promise<Response>((resolve) => { finish = resolve; }));
  render(<AssistantPanel {...props} editor={editor()} />);
  expect(button("Generate flowchart")).toBeDisabled();
  const field = screen.getByRole("textbox", { name: "Describe a process" });
  fireEvent.change(field, { target: { value: " " } });
  expect(button("Generate flowchart")).toBeDisabled();
  fireEvent.click(button("Request approval"));
  const generate = button("Generate flowchart");
  fireEvent.click(generate);
  fireEvent.click(generate);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("status")).toHaveTextContent("Generating flowchart");
  await act(async () => finish(respond({ graph })));
  expect(screen.getByRole("img", { name: "Preview of Approval" })).toBeVisible();
  expect(mocks.insert).not.toHaveBeenCalled();
  mocks.insert.mockImplementationOnce(() => { throw new Error("fixture"); });
  fireEvent.click(button("Insert into canvas"));
  expect(screen.getByRole("alert")).toHaveTextContent("Could not insert");
  fireEvent.click(button("Insert into canvas"));
  expect(mocks.insert).toHaveBeenCalledTimes(2);
  expect(button("Inserted")).toBeDisabled();
});

it("cancels and ignores a stale response when changing modes", async () => {
  let finish!: (response: Response) => void;
  fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => { finish = resolve; }))
    .mockResolvedValueOnce(respond({ brainstorm }));
  render(<AssistantPanel {...props} editor={editor()} />);
  fireEvent.click(button("Support triage"));
  fireEvent.click(button("Generate flowchart"));
  const signal = fetchMock.mock.calls[0][1].signal as AbortSignal;
  fireEvent.click(screen.getByRole("tab", { name: "Brainstorm" }));
  expect(signal.aborted).toBe(true);
  await act(async () => finish(respond({ graph })));
  expect(screen.queryByText("Approval")).not.toBeInTheDocument();
  fireEvent.click(button("Improve onboarding"));
  fireEvent.click(button("Generate ideas"));
  expect(await screen.findByText("One idea")).toBeVisible();
  expect(button("Insert sticky notes")).toBeEnabled();
  expect(mocks.insert).not.toHaveBeenCalled();
});

it("binds pending results to the originating page", async () => {
  let page = "page:one";
  let finish!: (response: Response) => void;
  const instance = { getCurrentPageId: () => page, getIsReadonly: () => false } as unknown as Editor;
  fetchMock.mockReturnValueOnce(new Promise<Response>((resolve) => { finish = resolve; }));
  render(<AssistantPanel {...props} editor={instance} />);
  fireEvent.click(button("Support triage"));
  fireEvent.click(button("Generate flowchart"));
  page = "page:two";
  await act(async () => finish(respond({ graph })));
  expect(screen.queryByText("Approval")).not.toBeInTheDocument();
});

it("extracts current content, summarizes it and copies readable plain text", async () => {
  const content = { title: "Fixture", elements: [{ id: "e1", type: "note", text: "Planning" }], relationships: [] };
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  mocks.extract.mockReturnValue(content);
  fetchMock.mockResolvedValue(respond({ summary }));
  const instance = editor();
  render(<AssistantPanel {...props} editor={instance} />);
  fireEvent.click(screen.getByRole("tab", { name: "Summary" }));
  fireEvent.click(button("Summarize page"));
  expect(mocks.extract).toHaveBeenCalledWith(instance, "Fixture");
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ content });
  expect(await screen.findByText("Plans")).toBeVisible();
  expect(screen.queryByText("Action items")).not.toBeInTheDocument();
  fireEvent.click(button("Copy summary"));
  await waitFor(() => expect(writeText).toHaveBeenCalledWith("Overview\nPlans\n\nKey points\n- Discuss"));
  expect(mocks.insert).not.toHaveBeenCalled();
});

it.each([
  [429, "RATE_LIMITED", /request limit/],
  [504, "TIMEOUT", /timed out/],
  [502, "INVALID_RESPONSE", /invalid response/],
] as const)("shows sanitized %s feedback and allows a manual retry", async (status, code, text) => {
  fetchMock.mockResolvedValue(respond({ error: { code, message: "raw private provider message" } }, status));
  render(<AssistantPanel {...props} editor={editor()} />);
  fireEvent.click(button("Request approval"));
  fireEvent.click(button("Generate flowchart"));
  expect(await screen.findByRole("alert")).toHaveTextContent(text);
  expect(screen.queryByText("raw private provider message")).not.toBeInTheDocument();
  expect(button("Generate flowchart")).toBeEnabled();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("offers only summary to a read-only editor", () => {
  render(<AssistantPanel {...props} role="viewer" editor={editor(true)} />);
  expect(screen.queryByRole("tab", { name: "Flowchart" })).not.toBeInTheDocument();
  expect(screen.queryByRole("tab", { name: "Brainstorm" })).not.toBeInTheDocument();
  expect(button("Summarize page")).toBeEnabled();
  expect(mocks.insert).not.toHaveBeenCalled();
});
