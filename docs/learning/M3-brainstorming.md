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
