import { Graph, layout, type EdgeLabel, type GraphLabel, type NodeLabel } from "@dagrejs/dagre";

import type { Flowchart } from "./schema";

export type Point = { x: number; y: number };
export type PositionedNode = Flowchart["nodes"][number] & Point & { width: number; height: number };
export type PositionedEdge = Flowchart["edges"][number] & { points: Point[] };
export type PositionedFlowchart = {
  title: string;
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  bounds: Point & { width: number; height: number };
};

function nodeSize(node: Flowchart["nodes"][number]) {
  const characters = [...node.label].length;
  const lines = node.label.split(/\r?\n/).reduce(
    (count, line) => count + Math.max(1, Math.ceil([...line].length / 28)), 0,
  );
  const labelWidth = Math.min(characters, 28) * 13;
  const labelHeight = lines * 27;
  switch (node.type) {
    case "decision":
      return { width: Math.max(220, labelWidth + 124), height: Math.max(140, labelHeight * 2 + 44) };
    case "input_output":
      return { width: Math.max(192, labelWidth + 90), height: Math.max(74, labelHeight + 42) };
    default:
      return { width: Math.max(164, labelWidth + 52), height: Math.max(72, labelHeight + 42) };
  }
}

export function layoutFlowchart(flowchart: Flowchart): PositionedFlowchart {
  const graph = new Graph<GraphLabel, NodeLabel, EdgeLabel>({ multigraph: true });
  graph.setGraph({
    rankdir: "TB", nodesep: 64, ranksep: 96, edgesep: 28, marginx: 24, marginy: 24,
    acyclicer: "greedy",
  });

  const ids = new Map(flowchart.nodes.map((node, index) => [node.id, String(index)]));
  for (const node of flowchart.nodes) graph.setNode(ids.get(node.id)!, nodeSize(node));
  const edges = flowchart.edges.map((edge, index) => {
    const ref = { v: ids.get(edge.source)!, w: ids.get(edge.target)!, name: String(index) };
    graph.setEdge(ref, edge.label ? { width: [...edge.label].length * 10 + 12, height: 24 } : {});
    return ref;
  });
  layout(graph);

  return {
    title: flowchart.title,
    nodes: flowchart.nodes.map((node) => {
      const { x, y, width, height } = graph.node(ids.get(node.id)!)!;
      return { ...node, width, height, x: x! - width / 2, y: y! - height / 2 };
    }),
    edges: flowchart.edges.map((edge, index) => ({
      ...edge, points: graph.edge(edges[index])!.points ?? [],
    })),
    bounds: { x: 0, y: 0, width: graph.graph().width!, height: graph.graph().height! },
  };
}
