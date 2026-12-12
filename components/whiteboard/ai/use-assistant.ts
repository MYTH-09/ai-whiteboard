import { useLayoutEffect, useRef, useState } from "react";
import { useValue, type Editor, type TLPageId } from "tldraw";
import { AIError } from "@/lib/ai/errors";
import { promptInput } from "@/lib/ai/schemas";
import { extractBoardContent } from "@/lib/board-content/extract";
import { BoardContentError } from "@/lib/board-content/schema";
import { insertAssistantResult, isCanvasOnline } from "./insert-result";
import { requestAssistant, type AssistantResult, type Mode } from "./request";

type Scope = { boardId: string; editor: Editor; page: TLPageId };
type State = { scope: Scope; result?: AssistantResult; error?: string; feedback?: string; loading?: boolean; inserted?: boolean };

export function useAssistant(boardId: string, title: string, editor: Editor | null) {
  const page = useValue("AI page", () => editor?.getCurrentPageId(), [editor]);
  const online = useValue("AI canvas connection", () => Boolean(editor && isCanvasOnline(editor)), [editor]);
  const readOnly = useValue("AI canvas readonly", () => editor?.getIsReadonly() ?? true, [editor]);
  const [mode, setMode] = useState<Mode>("flowchart");
  const [prompts, setPrompts] = useState({ flowchart: "", brainstorm: "" });
  const [state, setState] = useState<State>();
  const [scopeKey, setScopeKey] = useState({ boardId, editor, page });
  if (scopeKey.boardId !== boardId || scopeKey.editor !== editor || scopeKey.page !== page) {
    setScopeKey({ boardId, editor, page });
    setState(undefined);
  }
  const active = useRef<AbortController | null>(null);
  const inserted = useRef<AssistantResult | null>(null);
  const current = state?.scope.boardId === boardId && state.scope.editor === editor &&
    state.scope.page === page ? state : undefined;

  function abortRequest() {
    active.current?.abort();
    active.current = null;
  }

  useLayoutEffect(() => abortRequest, [boardId, editor, page]);

  function changeMode(next: Mode) {
    if (next === mode) return;
    abortRequest();
    setState(undefined);
    setMode(next);
  }

  const prompt = mode === "summary" ? "" : prompts[mode];
  const canGenerate = Boolean(editor && page && !current?.loading &&
    (mode === "summary" ? online : promptInput.safeParse(prompt).success));

  async function generate() {
    if (active.current || !editor || !page || !canGenerate || editor.getCurrentPageId() !== page) return;
    const scope = { boardId, editor, page };
    const controller = new AbortController();
    active.current = controller;
    setState({ scope, loading: true });
    const isCurrent = () => active.current === controller && editor.getCurrentPageId() === page;
    try {
      const payload = mode === "summary" ? { content: extractBoardContent(editor, title) } : { prompt: prompt.trim() };
      const result = await requestAssistant(boardId, mode, payload, controller.signal);
      if (isCurrent()) setState({ scope, result });
    } catch (error) {
      if (isCurrent()) {
        setState({ scope, error: error instanceof AIError || error instanceof BoardContentError
          ? error.message : "Could not complete the request. Try again." });
      }
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  function cancel() {
    abortRequest();
    setState(undefined);
  }

  function insert() {
    const result = current?.result;
    if (!editor || !current || !result || result.mode === "summary" || inserted.current === result ||
      readOnly || !online || editor.getIsReadonly() || !isCanvasOnline(editor) ||
      editor.getCurrentPageId() !== current.scope.page) return;
    try {
      insertAssistantResult(editor, result);
      inserted.current = result;
      setState({ ...current, inserted: true, feedback: "Added to the canvas.", error: undefined });
      return true;
    } catch {
      setState({ ...current, error: "Could not insert the result. Check the available space and page shape limit, then try again." });
    }
  }

  async function copy() {
    if (!current || current.result?.mode !== "summary") return;
    const { overview, keyPoints, actionItems } = current.result.value;
    const list = (heading: string, items: string[]) => heading + "\n" + items.map((item) => `- ${item}`).join("\n");
    const text = ["Overview\n" + overview, list("Key points", keyPoints)];
    if (actionItems.length) text.push(list("Action items", actionItems));
    try {
      await navigator.clipboard.writeText(text.join("\n\n"));
      setState((state) => state === current ? { ...current, feedback: "Summary copied.", error: undefined } : state);
    } catch {
      setState((state) => state === current ? { ...current, error: "Could not copy the summary. Select and copy the text instead." } : state);
    }
  }

  return {
    mode, changeMode, prompt, setPrompt: (value: string) => {
      if (mode !== "summary") setPrompts((previous) => ({ ...previous, [mode]: value.slice(0, 4000) }));
    },
    current, canGenerate, generate, cancel, insert, copy, online, readOnly, page,
  };
}
