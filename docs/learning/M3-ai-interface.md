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
