import {
  createBindingId, createShapeId, toRichText,
  type TLArrowBinding, type TLArrowShape, type TLBindingCreate,
  type TLGeoShape, type TLPageId, type TLShapePartial,
} from "tldraw";

import type { Point, PositionedFlowchart, PositionedNode } from "./layout";

const styles = {
  start: { geo: "oval", color: "green" },
  process: { geo: "rectangle", color: "blue" },
  decision: { geo: "diamond", color: "orange" },
  input_output: { geo: "rhombus", color: "violet" },
  end: { geo: "oval", color: "green" },
} satisfies Record<PositionedNode["type"], Pick<TLGeoShape["props"], "geo" | "color">>;

function anchor(node: PositionedNode, point: Point | undefined) {
  if (!point) return { x: 0.5, y: 0.5 };
  // Dagre clips routes against rectangles. Inset diamond anchors further so
  // tldraw can intersect the actual outline, even for diagonal connections.
  const factor = node.type === "decision" ? 0.45 : 0.7;
  const inset = (value: number) => 0.5 + factor * (Math.max(0, Math.min(1, value)) - 0.5);
  return {
    x: inset((point.x - node.x) / node.width),
    y: inset((point.y - node.y) / node.height),
  };
}

function absoluteAnchor(node: PositionedNode, point: Point) {
  return { x: node.x + point.x * node.width, y: node.y + point.y * node.height };
}

function nativeBend(start: Point, end: Point, points: Point[]) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distance = Math.hypot(dx, dy);
  if (!distance) return 0;
  let bend = 0;
  for (const point of points.slice(1, -1)) {
    // A native curved arrow has one handle, offset perpendicular to the endpoints.
    const offset = (dx * (point.y - start.y) - dy * (point.x - start.x)) / distance;
    if (Math.abs(offset) > Math.abs(bend)) bend = offset;
  }
  return Math.abs(bend) < 8 ? 0 : Math.max(-240, Math.min(240, bend));
}

export function mapFlowchartShapes(graph: PositionedFlowchart, position: Point, pageId: TLPageId) {
  const offset = { x: position.x - graph.bounds.x, y: position.y - graph.bounds.y };
  const nodes = new Map<string, { node: PositionedNode; id: ReturnType<typeof createShapeId> }>();
  const shapes: (TLShapePartial<TLGeoShape> | TLShapePartial<TLArrowShape>)[] = [];
  const bindings: TLBindingCreate<TLArrowBinding>[] = [];

  for (const node of graph.nodes) {
    const id = createShapeId();
    nodes.set(node.id, { node, id });
    shapes.push({
      id, parentId: pageId, type: "geo", x: node.x + offset.x, y: node.y + offset.y,
      props: {
        ...styles[node.type],
        w: node.width, h: node.height, size: "s", font: "sans", fill: "semi", dash: "solid",
        richText: toRichText(node.label),
      },
    });
  }

  for (const edge of graph.edges) {
    const source = nodes.get(edge.source);
    const target = nodes.get(edge.target);
    if (!source || !target) throw new Error("Flowchart edge references a missing node.");

    const startAnchor = anchor(source.node, edge.points[0]);
    const endAnchor = anchor(target.node, edge.points.at(-1));
    const start = absoluteAnchor(source.node, startAnchor);
    const end = absoluteAnchor(target.node, endAnchor);
    const id = createShapeId();
    shapes.push({
      id, parentId: pageId, type: "arrow", x: start.x + offset.x, y: start.y + offset.y,
      props: {
        start: { x: 0, y: 0 },
        end: { x: end.x - start.x, y: end.y - start.y },
        bend: nativeBend(start, end, edge.points),
        arrowheadStart: "none", arrowheadEnd: "arrow", dash: "solid", size: "s", font: "sans",
        richText: toRichText(edge.label ?? ""),
      },
    });
    for (const [terminal, toId, normalizedAnchor] of [
      ["start", source.id, startAnchor], ["end", target.id, endAnchor],
    ] as const) {
      bindings.push({
        id: createBindingId(), type: "arrow", fromId: id, toId,
        props: { terminal, normalizedAnchor, isPrecise: true, isExact: false, snap: "none" },
      });
    }
  }

  return { shapes, bindings };
}
