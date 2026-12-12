# M2 — Whiteboard editor

An infinite canvas separates world/page coordinates from screen coordinates. Camera pan and zoom transform the view without changing document positions. Shapes have stable IDs and typed properties. Native arrow bindings reference shapes, so moving a node can update its connected arrow. Rich text is structured content, not merely a string. Use native conversion helpers for text creation/extraction.

## Document vs session
Document records contain pages, shapes, assets, bindings and schema. Session records contain camera, current page and selection; presence is transient. Sharing session state as document data would make collaborators fight over viewport and selection.

## Integration
A client-only tldraw component lives in a full-height editor shell. Native toolbar and formatting controls are retained; final refinement moves desktop formatting left and leaves mobile popover behavior. Theme follows application light/dark/system. Unsupported asset upload and user export are excluded; internal thumbnail export remains supported. Avoid remounting editor when toggling AI panel: remount may recreate store, lose transient state and reconnect socket.

## Undo and bindings
Create shapes before their bindings. Fresh IDs prevent collisions. Group generated insertion into one history operation; rollback if creation fails. Undo is a user-facing history operation, not a database transaction. Native sync propagates document mutations.

## Practice
Move a generated node, inspect arrow attachment, undo the whole insertion, redo, reload. Explain why native shapes are more useful than a generated image.

## Inspect the integration boundary

[`BoardCanvas`](../../components/whiteboard/board-canvas.tsx) dynamically imports `BoardCanvasClient` with SSR disabled. Browser-based SDK code can then rely on DOM APIs. [`useBoardDocument`](../../components/whiteboard/use-board-document.ts) owns connection setup. The editor UI consumes that store without owning authentication. [`configureCanvasContent`](../../components/whiteboard/canvas-policy.ts) rejects file/import handlers and pastes URLs as plain text. `canvasUiOverrides` removes export actions, while programmatic image export stays available for thumbnails.

The native desktop style controls are composed into the tldraw `MenuPanel` slot in [board-canvas-client.tsx](../../components/whiteboard/board-canvas-client.tsx). The SDK still uses `StylePanel` for its mobile popover. This keeps controls and keyboard shortcuts within the SDK's component model.
