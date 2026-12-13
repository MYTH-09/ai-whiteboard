# M3 — Flowchart generation

A directed graph consists of vertices and directed edges. A node represents an operation, decision, input/output or terminator; edge labels describe conditions. Cycles represent retry loops; disconnected components represent independent workflows. AI generates semantic graph JSON, not coordinates or executable code.

## Validation
Unique IDs, valid source/target references, supported node types, bounded labels and 30 nodes/60 edges. Distinct labeled parallel connections supported. Reject duplicate edges and empty graphs. A cycle is not inherently invalid.

## Layout
Dagre 3.1.5 assigns hierarchical positions. Configuration: top-to-bottom, node separation 64px, rank separation 96px, margin 24px. Node dimensions account for labels. Dagre returns center positions; convert to top-left by subtracting half width/height. Layout adapter independent of Gemini and tldraw. Do not claim exact internal algorithm complexity without checking library implementation.

## Rendering
Map start/end to oval, process rectangle, decision diamond, input/output parallelogram. Native rich text and fresh shape IDs. Map semantic node IDs to shape IDs, create arrows and endpoint bindings. Final refinement uses straight connectors for aligned paths and native elbows for turns; preview approximates native routing. Dense paths can cross/share segments. Moving nodes recalculates paths.

## Insertion
Translate graph bounds to a target page position, create all shapes/bindings in one undoable operation, reject a read-only editor and, at the assistant boundary, a disconnected editor, rollback failures. Preview does not mutate document. Repeated insertion gets fresh IDs.

## Decision history
Custom layered layout considered for learning and dependency size; Dagre retained after actual diagrams proved readable. No benchmark proves custom faster. Replace only for demonstrated need.

## Practice
Generate a login retry loop and inspect direction, bindings and label placement. Explain graph validation vs layout, center conversion and why routing is distinct from node placement.

## From layout to edits

[`layoutFlowchart`](../../lib/flowchart/layout.ts) uses a named multigraph. An edge name preserves two connections with different labels between the same nodes. A node center of `(100, 80)` and size `(60, 40)` becomes a tldraw top-left position of `(70, 60)`. This conversion lets the SVG preview and canvas share the boxes.

[`flowchartConnectors`](../../lib/flowchart/connectors.ts) chooses native connector kinds and anchors. [`mapFlowchartShapes`](../../lib/flowchart/tldraw-shapes.ts) maps input/output to the SDK's `rhombus` geometry, the slanted parallelogram. A native `arc` arrow with `bend: 0` is straight. An `elbow` arrow uses edge-point bindings. The preview uses an approximation through the same anchors, and the SDK owns routing on the actual canvas. Dagre's arbitrary waypoints cannot be assigned to a native arrow.

## Walk a login retry loop through the pipeline

1. The user asks for a login workflow. Gemini describes named nodes and directed edges. A decision branches on whether input is valid. The invalid branch can return to an earlier step.
2. Server validation checks the shapes of the arrays and then their relationships. A DAG is a directed graph with no directed cycle. This feature permits cycles and self-loops, so checking for a DAG would reject useful workflows.
3. The adapter estimates node sizes from input labels. Dagre ranks and orders those boxes, positions them, and supplies edge points. The adapter uses a greedy cycle-handling option and keeps the original direction in the returned semantic edges. Disconnected components are also valid.
4. The browser draws the preview. On explicit insertion it maps node IDs to fresh tldraw shape IDs, creates arrows and binds each terminal. Moving a node later asks tldraw to reroute the bound arrow.

```ts
const graph = new Graph<GraphLabel, NodeLabel, EdgeLabel>({ multigraph: true });
graph.setGraph({
  rankdir: "TB", nodesep: 64, ranksep: 96, edgesep: 28, marginx: 24, marginy: 24,
  acyclicer: "greedy",
});
```

A multigraph gives parallel edges independent identities. `rankdir` stacks levels top to bottom. `nodesep` and `ranksep` separate neighbors and levels respectively. The layout uses a label length heuristic, so variable-width glyphs and dense diagrams can still make labels or connector routes crowd. [Dagre adapter](../../lib/flowchart/layout.ts)

```mermaid
flowchart LR
    P[Prompt] --> J[Validated semantic graph]
    J --> D[Dagre positions and waypoints]
    D --> V[Read-only SVG preview]
    D --> C[Native tldraw shape mapping]
    C --> A[Edit and synchronize after explicit insertion]
```
