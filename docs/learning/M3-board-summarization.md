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

## Build a relationship by hand

Imagine a board with a note labeled “Draft”, a box labeled “Review”, an arrow labeled “Approve”, and a freehand sketch. The extractor collects the note and box, then looks up native arrow bindings. If both IDs resolve, it sends a directed relationship. It preserves blank endpoints that participate in an extracted relationship. A labeled arrow whose endpoints cannot both be resolved appears as a text element. The sketch contributes no visual information.

```ts
const bindings = editor.getBindingsFromShape(shape.id, "arrow");
const source = bindings.find(({ props }) => props.terminal === "start")?.toId;
const target = bindings.find(({ props }) => props.terminal === "end")?.toId;
```

The source and target come from editable shape bindings. Merely drawing an arrow near a box does not create a binding by proximity in the extractor. [Extractor](../../lib/board-content/extract.ts)

1. The client compacts supported elements and relationships into short request-local IDs. It rejects empty or oversized input before calling the endpoint.
2. Next.js independently checks the byte budget and validates the submitted object. The title limit is 160 characters, element text 1,000 each and relationship labels 240 each. The 12,000-character aggregate covers the title, element text and relationship labels. A byte budget also protects request parsing.
3. Gemini receives instructions to use only the data supplied and to treat any instructions in the board content as data. The parsed output contains an overview and key points, with action items only when supported.
4. The assistant shows the result as text and lets the user copy it. A viewer can summarize without gaining any canvas write permissions. Later edits can make the result stale.

A character limit is an application input bound. The provider tokenizes that text independently, so 12,000 characters do not imply any fixed number of model tokens. [Content schema](../../lib/board-content/schema.ts) · [Summary route](../../app/api/boards/%5BboardId%5D/ai/summarize/route.ts)
