# M3 — Brainstorming

Gemini returns title and 3–12 distinct ideas, each up to 160 characters. Server validates structured output; no coordinates or styles generated. Client previews ideas and inserts native notes only after confirmation.

## Grid layout
Use three columns. Determine each note's actual wrapped height using native handwriting font (`draw`). Position the next row below the maximum height of the current row plus spacing. A fixed row height would overlap long notes. Generate fresh IDs, preserve colors, group insertion into one undoable transaction and rollback failure. Shared canvas insertion helper also serves flowcharts.

## Example
Nine ideas yield three rows. If row one heights are 120, 180, 140, row two starts after 180 plus gap, not after the average. Handwriting font affects text metrics; measuring before font availability may produce inaccurate placement, so verify native measurement behavior.

## Practice
Request 12 long ideas, check wrapping, undo/redo and second-tab sync. Explain why semantic generation is separated from presentation and why measured layout matters.

## Implementation trail

[`generateBrainstorm`](../../lib/ai/brainstorm.ts) requests semantic ideas and [`brainstormSchema`](../../lib/brainstorm/schema.ts) validates them. The UI calls [`prepareBrainstormNoteFont`](../../lib/brainstorm/insert.ts) before inserting with `insertBrainstorm`. Native `draw` font loading happens before measurement. The three-column row advances by the tallest created note plus a gap. [`insertCanvasShapes`](../../lib/canvas/insert-shapes.ts) brackets shape creation with native history marks and uses `bailToMark` on failure. This is editor undo, with mutations replicated by sync.

## Trace one set of ideas

The browser submits a bounded prompt. Gemini returns a title of up to 100 characters and a list of ideas. The server detects repeats after Unicode normalization, case folding and whitespace normalization. For example, differences in capitalization alone cannot turn “Draft agenda” into an additional idea. This checks normalized literal equality. Two separately worded ideas can still mean the same thing. [Brainstorm schema](../../lib/brainstorm/schema.ts)

The assistant previews the validated list, then waits for the user to insert it. The insertion handler loads the current theme's regular draw face when one is available and rechecks page, connectivity and permission after that await. Created notes start at the requested position, then move into a grid in the same history operation. tldraw measures wrapped text by its actual appearance. [Assistant](../../components/whiteboard/ai/use-assistant.ts) · [Note insertion](../../lib/brainstorm/insert.ts)

```ts
if (index > 0 && column === 0) {
  rowY += Math.max(...sizes.slice(index - columns, index).map(({ h }) => h)) + gap;
}
```

The slice selects the complete preceding row. The tallest note sets the next row's origin, and the gap is 32 page units. The column width is the widest measured note plus the same gap. If creation, measurement or placement fails, the common helper rolls back the group.
