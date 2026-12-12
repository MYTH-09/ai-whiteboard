import { createShapeId, PageRecordType, toRichText, type Editor } from "tldraw";
import { describe, expect, it, vi } from "vitest";

import { flowchartConnectors } from "@/lib/flowchart/connectors";
import { insertFlowchart } from "@/lib/flowchart/insert";
import { layoutFlowchart, type PositionedFlowchart } from "@/lib/flowchart/layout";
import { flowchartSchema, nodeTypes } from "@/lib/flowchart/schema";
import { mapFlowchartShapes } from "@/lib/flowchart/tldraw-shapes";

const input = {
  title: "Review",
  nodes: nodeTypes.map((type, index) => ({ id: `n${index}`, type, label: type })),
  edges: [
    { source: "n0", target: "n2" },
    { source: "n2", target: "n1", label: "Yes" },
    { source: "n2", target: "n1", label: "Maybe" },
    { source: "n2", target: "n3", label: "No" },
    { source: "n1", target: "n4" },
    { source: "n3", target: "n4" },
  ],
};

function checkBounds(graph: PositionedFlowchart) {
  graph.nodes.forEach((node, index) => {
    expect(node.x).toBeGreaterThanOrEqual(0);
    expect(node.y).toBeGreaterThanOrEqual(0);
    expect(node.x + node.width).toBeLessThanOrEqual(graph.bounds.width);
    expect(node.y + node.height).toBeLessThanOrEqual(graph.bounds.height);
    for (const other of graph.nodes.slice(index + 1)) {
      const overlaps = node.x < other.x + other.width && other.x < node.x + node.width &&
        node.y < other.y + other.height && other.y < node.y + node.height;
      expect(overlaps).toBe(false);
    }
  });
}

describe("flowchart graph", () => {
  it("rejects invalid structure, semantics and excessive inputs", () => {
    const invalid = [
      { ...input, nodes: [] },
      { ...input, nodes: [...input.nodes, input.nodes[0]] },
      { ...input, nodes: [...input.nodes, { id: "other", type: "custom", label: "Other" }] },
      { ...input, nodes: [...input.nodes, { id: "other", type: "process", label: "a".repeat(121) }] },
      { ...input, edges: [{ source: "n0", target: "missing" }] },
      { ...input, edges: [...input.edges, input.edges[0]] },
      { ...input, edges: [{ source: "n0", target: "n1", label: "a".repeat(49) }] },
      { ...input, nodes: Array.from({ length: 31 }, (_, i) => ({ id: `n${i}`, type: "start", label: "Start" })) },
      { ...input, edges: Array.from({ length: 61 }, (_, i) => ({ source: "n0", target: "n1", label: String(i) })) },
      { ...input, x: 0 },
    ];
    for (const graph of invalid) expect(flowchartSchema.safeParse(graph).success).toBe(false);
  });

  it("lays out a linear graph top-to-bottom", () => {
    const graph = flowchartSchema.parse({
      ...input, nodes: input.nodes.slice(0, 3),
      edges: [{ source: "n0", target: "n1" }, { source: "n1", target: "n2" }],
    });
    const positioned = layoutFlowchart(graph);
    expect(positioned.nodes[0].y).toBeLessThan(positioned.nodes[1].y);
    expect(positioned.nodes[1].y).toBeLessThan(positioned.nodes[2].y);
    checkBounds(positioned);
  });

  it("retains branches, merges, cycles, parallel edges and disconnected components", () => {
    const graph = flowchartSchema.parse({
      ...input,
      nodes: [...input.nodes, { id: "isolated", type: "process", label: "Unconnected" }],
      edges: [...input.edges,
        { source: "n4", target: "n0", label: "Restart" },
        { source: "n3", target: "n3", label: "Retry" }],
    });
    const positioned = layoutFlowchart(graph);
    expect(positioned.nodes).toHaveLength(6);
    expect(positioned.edges.map(({ points, ...edge }) => {
      expect(points.length).toBeGreaterThan(1);
      return edge;
    })).toEqual(graph.edges);
    expect(layoutFlowchart(graph)).toEqual(positioned);
    checkBounds(positioned);
  });

  it("lays out 30 nodes and 60 edges with maximum-length labels", () => {
    const graph = flowchartSchema.parse({
      title: "Maximum graph",
      nodes: Array.from({ length: 30 }, (_, i) => ({
        id: `n${i}`, type: "decision", label: "A long decision label ".repeat(6).slice(0, 120),
      })),
      edges: Array.from({ length: 60 }, (_, i) => ({
        source: `n${i % 30}`, target: `n${(i + 1) % 30}`, label: String(i).padStart(48, "a"),
      })),
    });
    const positioned = layoutFlowchart(graph);
    expect(positioned.nodes).toHaveLength(30);
    expect(positioned.edges).toHaveLength(60);
    checkBounds(positioned);
  });
});

describe("tldraw mapping", () => {
  const graph = layoutFlowchart(flowchartSchema.parse(input));
  const page = PageRecordType.createId("test");

  it("translates shapes and gives labeled arrows independent IDs and two native bindings", () => {
    const at = { x: 100, y: 300 };
    const first = mapFlowchartShapes(graph, at, page);
    const next = mapFlowchartShapes(graph, at, page);
    expect(new Set([...first.shapes, ...next.shapes].map(({ id }) => id)).size).toBe(22);
    expect(first.shapes.every(({ parentId }) => parentId === page)).toBe(true);
    expect(first.shapes.slice(0, 5).map((shape) => shape.type === "geo" && shape.props?.geo))
      .toEqual(["oval", "rectangle", "diamond", "rhombus", "oval"]);
    expect(first.shapes[0]).toMatchObject({
      x: graph.nodes[0].x + 100, y: graph.nodes[0].y + 300,
      props: { richText: toRichText(input.nodes[0].label) },
    });
    expect(first.shapes[6].props?.richText).toEqual(toRichText("Yes"));
    expect(first.bindings.slice(2, 4)).toMatchObject([
      { fromId: first.shapes[6].id, toId: first.shapes[2].id, props: { terminal: "start" } },
      { fromId: first.shapes[6].id, toId: first.shapes[1].id, props: { terminal: "end" } },
    ]);
    expect(new Set(first.bindings.map(({ id }) => id)).size).toBe(12);
    for (const [index, connector] of flowchartConnectors(graph).entries()) {
      expect(first.shapes[graph.nodes.length + index]).toMatchObject({
        type: "arrow", props: { bend: 0, kind: connector.kind, arrowheadEnd: "arrow" },
      });
      const snap = connector.kind === "elbow" ? "edge-point" : "none";
      expect(first.bindings[index * 2].props).toMatchObject({ snap });
      expect(first.bindings[index * 2 + 1].props).toMatchObject({ snap });
    }
    expect(first.shapes[0].id).not.toBe(createShapeId("n0"));
  });

  it("uses straight sequential arrows and orthogonal branch, merge and feedback previews", () => {
    const linear = layoutFlowchart(flowchartSchema.parse({
      ...input, nodes: input.nodes.slice(0, 2), edges: [{ source: "n0", target: "n1" }],
    }));
    expect(flowchartConnectors(linear)[0]).toMatchObject({ kind: "arc" });
    const cycle = layoutFlowchart(flowchartSchema.parse({
      ...input, edges: [...input.edges, { source: "n4", target: "n0" }, { source: "n3", target: "n3" }],
    }));
    const connectors = flowchartConnectors(cycle);
    expect(connectors.filter(({ kind }) => kind === "elbow").length).toBeGreaterThanOrEqual(3);
    expect(connectors.at(-1)).toMatchObject({ kind: "elbow" });
    expect(connectors.at(-1)!.previewPoints).toHaveLength(4);
    for (const { previewPoints } of connectors) {
      previewPoints.slice(1).forEach((point, index) => {
        const previous = previewPoints[index];
        expect(previous.x === point.x || previous.y === point.y).toBe(true);
      });
    }
  });

  it("rejects read-only insertion and rolls back if a binding is refused", () => {
    const editor = {
      getIsReadonly: vi.fn().mockReturnValueOnce(true).mockReturnValue(false),
      getCurrentPageId: () => page,
      canCreateShapes: () => true,
      markHistoryStoppingPoint: () => "mark",
      run: (fn: () => void) => fn(),
      createShapes: vi.fn(), createBindings: vi.fn(),
      getShape: () => true, getBinding: () => undefined,
      bailToMark: vi.fn(),
    };
    const insert = () => insertFlowchart(editor as unknown as Editor, graph, { x: 0, y: 0 });
    expect(insert).toThrow(/read-only/);
    expect(editor.createShapes).not.toHaveBeenCalled();
    expect(insert).toThrow(/Could not insert/);
    expect(editor.bailToMark).toHaveBeenCalledWith("mark");
  });
});
