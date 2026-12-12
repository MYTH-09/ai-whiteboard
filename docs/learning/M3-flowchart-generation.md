# M3 — Flowchart generation

A directed graph consists of vertices and directed edges. A node represents an operation, decision, input/output or terminator; edge labels describe conditions. Cycles represent retry loops; disconnected components represent independent workflows. AI generates semantic graph JSON, not coordinates or executable code.

## Validation
Unique IDs, valid source/target references, supported node types, bounded labels and 30 nodes/60 edges. Distinct labeled parallel connections supported. Reject duplicate edges and empty graphs. A cycle is not inherently invalid.

## Layout
Dagre 3.1.5 assigns hierarchical positions. Configuration: top-to-bottom, node separation 64px, rank separation 96px, margin 24px. Node dimensions account for labels. Dagre returns center positions; convert to top-left by subtracting half width/height. Layout adapter independent of Gemini and tldraw. Do not claim exact internal algorithm complexity without checking library implementation.

## Rendering
Map start/end to oval, process rectangle, decision diamond, input/output parallelogram. Native rich text and fresh shape IDs. Map semantic node IDs to shape IDs, create arrows and endpoint bindings. Final refinement uses straight connectors for aligned paths and native elbows for turns; preview approximates native routing. Dense paths can cross/share segments. Moving nodes recalculates paths.

## Insertion
Translate graph bounds to a target page position, create all shapes/bindings in one undoable operation, reject read-only or disconnected editor, rollback failures. Preview does not mutate document. Repeated insertion gets fresh IDs.

## Decision history
Custom layered layout considered for learning and dependency size; Dagre retained after actual diagrams proved readable. No benchmark proves custom faster. Replace only for demonstrated need.

## Practice
Generate a login retry loop and inspect direction, bindings and label placement. Explain graph validation vs layout, center conversion and why routing is distinct from node placement.

## From layout to edits

[`layoutFlowchart`](../../lib/flowchart/layout.ts) uses a named multigraph. An edge name preserves two connections with different labels between the same nodes. A node center of `(100, 80)` and size `(60, 40)` becomes a tldraw top-left position of `(70, 60)`. This conversion lets the SVG preview and canvas share the boxes.

[`flowchartConnectors`](../../lib/flowchart/connectors.ts) chooses native connector kinds and anchors. [`mapFlowchartShapes`](../../lib/flowchart/tldraw-shapes.ts) maps input/output to the SDK's `rhombus` geometry, the slanted parallelogram. A native `arc` arrow with `bend: 0` is straight. An `elbow` arrow uses edge-point bindings. The preview uses an approximation through the same anchors, and the SDK owns routing on the actual canvas. Dagre's arbitrary waypoints cannot be assigned to a native arrow.
