import type { Point, PositionedEdge, PositionedFlowchart, PositionedNode } from "./layout";

const middle = (a: number, b: number) => (a + b) / 2;
const center = (node: PositionedNode) => ({ x: node.x + node.width / 2, y: node.y + node.height / 2 });
const absolute = (node: PositionedNode, anchor: Point) => ({
  x: node.x + anchor.x * node.width,
  y: node.y + anchor.y * node.height,
});

function connector(source: PositionedNode, target: PositionedNode, edge: PositionedEdge) {
  const a = center(source);
  const b = center(target);
  const sameColumn = Math.abs(a.x - b.x) < 1;
  const sameRow = Math.abs(a.y - b.y) < 1;
  // A Dagre detour on an otherwise aligned edge can indicate a feedback lane.
  const keepsColumn = sameColumn && edge.points.every(({ x }) => Math.abs(x - a.x) < 2);
  const keepsRow = sameRow && edge.points.every(({ y }) => Math.abs(y - a.y) < 2);
  const straight = source.id !== target.id && (keepsColumn || keepsRow);
  const vertical = !sameRow;
  const forward = vertical ? a.y < b.y : a.x < b.x;
  const flank = edge.points.reduce((furthest, point) => (
    Math.abs(point.x - middle(a.x, b.x)) > Math.abs(furthest.x - middle(a.x, b.x)) ? point : furthest
  ), { x: middle(a.x, b.x), y: middle(a.y, b.y) });
  const returnLane = source.id === target.id || (sameColumn && !forward && !keepsColumn);
  const goesRight = flank.x >= middle(a.x, b.x);

  const startAnchor = returnLane
    ? { x: goesRight ? 1 : 0, y: source.id === target.id ? 0.34 : 0.5 }
    : vertical ? { x: 0.5, y: forward ? 1 : 0 } : { x: forward ? 1 : 0, y: 0.5 };
  const endAnchor = returnLane
    ? { x: startAnchor.x, y: source.id === target.id ? 0.66 : 0.5 }
    : { x: 1 - startAnchor.x, y: 1 - startAnchor.y };
  const start = absolute(source, startAnchor);
  const end = absolute(target, endAnchor);
  let points = [start, end];
  if (returnLane) {
    const lane = goesRight ? Math.max(start.x + 48, end.x + 48, flank.x)
      : Math.min(start.x - 48, end.x - 48, flank.x);
    points = [start, { x: lane, y: start.y }, { x: lane, y: end.y }, end];
  } else if (!straight && vertical) {
    const y = middle(start.y, end.y);
    points = [start, { x: start.x, y }, { x: end.x, y }, end];
  } else if (!straight) {
    const x = middle(start.x, end.x);
    points = [start, { x, y: start.y }, { x, y: end.y }, end];
  }

  return {
    kind: straight ? "arc" as const : "elbow" as const,
    start, end, startAnchor, endAnchor,
    previewPoints: points.filter((point, i) => i === 0 || point.x !== points[i - 1].x || point.y !== points[i - 1].y),
  };
}

export function flowchartConnectors(graph: PositionedFlowchart) {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  return graph.edges.map((edge) => {
    const source = nodes.get(edge.source);
    const target = nodes.get(edge.target);
    if (!source || !target) throw new Error("Flowchart edge references a missing node.");
    return { ...edge, ...connector(source, target, edge) };
  });
}
