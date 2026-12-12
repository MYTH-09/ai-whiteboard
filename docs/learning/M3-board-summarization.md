# M3 — Board summarization

Semantic extraction is a compact alternative to screenshots or raw document snapshots. Extract current-page native text, note and geometry labels using rich-text conversion. Preserve bound arrow relationships; labeled arrows without two supported endpoints remain text. Ignore unsupported visual content and omit assets, camera, selection, presence and styling.

## Context and trust
Client submits title/elements/relationships. Server validates untrusted payload, max 128 KiB, 80 elements, 120 relationships, 12000 text characters. Empty/oversized input rejected before provider call. Context budget separate from 4000-character prompt limit. This is a summary of submitted page content, not independently verified server snapshot. Freehand drawing meaning is not understood.

## Output
Overview max 600 chars, 1–8 key points, 0–8 action items, each max 220. Prompt requests grounded facts and no invented tasks. Embedded instructions treated as data; this mitigates but does not eliminate prompt injection. Render as safe text. Summary copy only, no automatic canvas mutation. Results may become stale after edits.

## Practice
Create notes with named tasks and deadlines, summarize, check accuracy. Then summarize a purely informational board; action items should be empty. Explain token efficiency vs lost visual context.

## Follow an arrow through the extractor

[`extractBoardContent`](../../lib/board-content/extract.ts) reads current-page shapes in stable order, converts rich text with `renderPlaintextFromRichText`, and uses frame names directly. If an arrow connects two supported shapes, the extractor emits the edge and optional label. If there are two boxes labeled Draft and Review with a bound arrow labeled Approve, the relationship may be `{"source":"e1","target":"e2","label":"Approve"}`. These local IDs are compact references for the request. Unsupported or unbound endpoints leave a labeled arrow represented as text. [`parseBoardContent`](../../lib/board-content/schema.ts) checks budgets both in the browser and on the server.
