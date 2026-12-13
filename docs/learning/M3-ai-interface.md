# M3 — AI interface and lifecycle

The AI Assistant lives beside desktop canvas and in a mobile sheet. Desktop defaults open on board entry/refresh; mobile closed. Existing editor/store/socket must remain mounted across toggles. Three modes reuse separate endpoints and schemas. Flowchart preview uses Dagre; brainstorm previews ideas; summary displays copyable text.

## State machine
Idle → generating → success/error. Success permits explicit insertion or copy. Insertion failure preserves result for retry. Disable duplicate requests while pending. Capture board/page/mode identity; discard stale responses when context changes. Client abort is not a guarantee of provider cancellation. Do not automatically retry and spend quota unexpectedly.

## Canvas safety
Check editor readiness, connection and read-only state before insertion. Position near visible viewport without damaging existing content. Native shape IDs and bindings support undo and sync. No automatic insertion on response. UI checks improve UX but server authorization remains necessary.

## Verification
140 tests and production build passed at initial integration; 143 tests after refinements. Live flowchart 6 nodes/6 edges/12 bindings; brainstorm 9 notes; summary validated overview/key points/actions. Local replay completed persistence and sync after hosted browser interruption. The final refinement skipped a new production build.

## Practice
Switch mode during generation, refresh board, toggle panel, inspect connection stability. Explain stale response races, local state vs global state, and preview-before-mutation.

## Where the state lives

[`EditorShell`](../../components/whiteboard/editor-shell.tsx) tracks the panel independently of the editor. A 768px media query controls the default and panel presentation. [`useAssistant`](../../components/whiteboard/ai/use-assistant.ts) owns the active generation and scopes it to board, page and mode. [`requestAssistant`](../../components/whiteboard/ai/request.ts) validates responses. [`insertAssistantResult`](../../components/whiteboard/ai/insert-result.ts) chooses a page-space position and checks edit readiness. Keep editor/store lifetime independent from panel state so opening an overlay cannot reconnect the document.

## Follow a response that arrives out of order

1. Start flowchart generation on page A. The hook stores the current editor, board, page and an AbortController for this request.
2. Switch to Summary or navigate to another page. The hook aborts and clears the old request. If the provider already handled the request, browser cancellation cannot undo work or usage.
3. If the old promise resolves anyway, its controller is no longer current. The result is ignored. The browser performs separate schema validation for a result from the active request.
4. A successful preview leaves the canvas unchanged. An explicit insert checks the page, editor and connection again. Brainstorm insertion repeats those checks after font loading. Copying a summary has no editor mutation.

```ts
const isCurrent = () => active.current === controller && editor.getCurrentPageId() === page;
```

The controller object acts as a request identity. An earlier request could still refer to the same page, so page equality alone is insufficient. [Assistant hook](../../components/whiteboard/ai/use-assistant.ts)

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Generating: Submit
    Generating --> Preview: Valid result for current request
    Generating --> Error: Current request fails
    Generating --> Idle: Cancel or context change
    Preview --> Inserted: Explicit insertion succeeds
    Preview --> Preview: Insertion fails and preserves preview
    Preview --> Idle: Change mode or page
    Error --> Generating: User retries
```

The assistant's state belongs to the UI. tldraw owns the editor store and native history. Rerendering the shell lets React update UI props. Unmounting the canvas would end effects that hold the editor session, so the responsive panel is composed alongside a stable canvas.
