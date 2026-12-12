import {
  createBindingId, createShapeId, toRichText,
  type TLArrowBinding, type TLArrowShape, type TLBindingCreate,
  type TLGeoShape, type TLPageId, type TLShapePartial,
} from "tldraw";

import { flowchartConnectors } from "./connectors";
import type { Point, PositionedFlowchart, PositionedNode } from "./layout";

const styles = {
  start: { geo: "oval", color: "green" },
  process: { geo: "rectangle", color: "blue" },
  decision: { geo: "diamond", color: "orange" },
  input_output: { geo: "rhombus", color: "violet" },
  end: { geo: "oval", color: "green" },
} satisfies Record<PositionedNode["type"], Pick<TLGeoShape["props"], "geo" | "color">>;

export function mapFlowchartShapes(graph: PositionedFlowchart, position: Point, pageId: TLPageId) {
  const offset = { x: position.x - graph.bounds.x, y: position.y - graph.bounds.y };
  const nodes = new Map<string, ReturnType<typeof createShapeId>>();
  const shapes: (TLShapePartial<TLGeoShape> | TLShapePartial<TLArrowShape>)[] = [];
  const bindings: TLBindingCreate<TLArrowBinding>[] = [];

  for (const node of graph.nodes) {
    const id = createShapeId();
    nodes.set(node.id, id);
    shapes.push({
      id, parentId: pageId, type: "geo", x: node.x + offset.x, y: node.y + offset.y,
      props: {
        ...styles[node.type],
        w: node.width, h: node.height, size: "s", font: "sans", fill: "semi", dash: "solid",
        richText: toRichText(node.label),
      },
    });
  }

  for (const edge of flowchartConnectors(graph)) {
    const { start, end, startAnchor, endAnchor, kind } = edge;
    const source = nodes.get(edge.source)!;
    const target = nodes.get(edge.target)!;
    const id = createShapeId();
    shapes.push({
      id, parentId: pageId, type: "arrow", x: start.x + offset.x, y: start.y + offset.y,
      props: {
        start: { x: 0, y: 0 },
        end: { x: end.x - start.x, y: end.y - start.y },
        kind, bend: 0, elbowMidPoint: 0.5,
        arrowheadStart: "none", arrowheadEnd: "arrow", dash: "solid", size: "s", font: "sans",
        richText: toRichText(edge.label ?? ""),
      },
    });
    for (const [terminal, toId, normalizedAnchor] of [
      ["start", source, startAnchor], ["end", target, endAnchor],
    ] as const) {
      bindings.push({
        id: createBindingId(), type: "arrow", fromId: id, toId,
        props: {
          terminal, normalizedAnchor: kind === "arc" ? { x: 0.5, y: 0.5 } : normalizedAnchor,
          isPrecise: kind === "elbow", isExact: false, snap: kind === "elbow" ? "edge-point" : "none",
        },
      });
    }
  }

  return { shapes, bindings };
}
