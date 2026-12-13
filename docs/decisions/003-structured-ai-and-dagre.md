# Server-side structured AI and deterministic diagram layout

**Status** · Accepted and implemented. This consolidates the Gemini and Dagre decisions. The additional alternatives are retrospective.

## Context and problem

Users need generated content that remains editable. AI responses are untrusted and provider calls incur costs. The canvas needs consistent placement, native shapes and a way to undo insertion.

## Decision and rationale

Call Gemini from the server after board authorization and requester quota admission. Request a structured response, then validate the actual output with Zod and graph checks. Generate semantic nodes and edges rather than positions. Lay out valid graphs with Dagre and map them to native tldraw records and arrow bindings. Require explicit insertion and group it in editor history.

A custom layered layout was considered in the existing decisions. Dagre avoids writing ranking and crossing reduction. Other retrospective options include accepting model coordinates, generating a flat graphic, or calling Gemini directly from the browser. Those alternatives reduce editability, consistency or control over secrets and quotas.

## Trade-offs and consequences

Provider schema compatibility and structured response validation are separate concerns. A locally valid schema can exceed a provider complexity constraint. Dagre positioning is deterministic for the same graph, while Gemini output can vary. Native elbow routing does not support every Dagre waypoint, and dense routes can cross. Summaries describe user-provided semantic content and still require human review.

[AI service](../../lib/ai/service.ts) · [Flowchart schema](../../lib/flowchart/schema.ts) · [Dagre layout](../../lib/flowchart/layout.ts) · [Canvas insertion](../../lib/canvas/insert-shapes.ts)
