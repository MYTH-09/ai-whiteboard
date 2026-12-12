import { useId } from "react";
import { flowchartConnectors } from "@/lib/flowchart/connectors";
import type { PositionedFlowchart, PositionedNode } from "@/lib/flowchart/layout";

function Outline({ node }: { node: PositionedNode }) {
  const { width: w, height: h, type } = node;
  if (type === "decision") return <polygon points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`} />;
  if (type === "input_output") return <polygon points={`24,0 ${w},0 ${w - 24},${h} 0,${h}`} />;
  return <rect width={w} height={h} rx={type === "process" ? 4 : h / 2} />;
}

export function FlowchartPreview({ graph }: { graph: PositionedFlowchart }) {
  const marker = useId();
  const connectors = flowchartConnectors(graph);
  const points = connectors.flatMap(({ previewPoints }) => previewPoints);
  const minX = Math.min(0, ...points.map(({ x }) => x - 8));
  const maxX = Math.max(graph.bounds.width, ...points.map(({ x }) => x + 8));
  return (
    <section aria-label="Flowchart result" className="space-y-2">
      <h3 className="text-sm font-semibold break-words">{graph.title}</h3>
      <p className="text-xs text-muted-foreground">{graph.nodes.length} nodes · {graph.edges.length} connections</p>
      <div className="max-h-80 overflow-auto rounded-lg border bg-background">
        <svg
          role="img"
          aria-label={`Preview of ${graph.title}`}
          viewBox={`${minX} 0 ${maxX - minX} ${graph.bounds.height}`}
          width={Math.max(240, Math.round((maxX - minX) * 0.62))}
          className="block h-auto max-w-full select-none text-violet-700 dark:text-violet-300"
        >
          <defs>
            <marker id={marker} markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
              <path d="M0 0 L9 4.5 L0 9 Z" className="fill-current" />
            </marker>
          </defs>
          {connectors.map(({ previewPoints: points, label }, index) => {
            const segment = Math.floor((points.length - 1) / 2);
            const a = points[segment];
            const b = points[segment + 1];
            const middle = a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : undefined;
            return (
              <g key={index}>
                <polyline
                  points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
                  fill="none" stroke="currentColor" strokeWidth="2" markerEnd={`url(#${marker})`}
                />
                {label && middle && (
                  <text
                    x={middle.x + 8} y={middle.y - 7} fontSize={15}
                    className="fill-foreground stroke-background [paint-order:stroke] [stroke-width:5px]"
                  >
                    {label}
                  </text>
                )}
              </g>
            );
          })}
          {graph.nodes.map((node) => (
            <g key={node.id} transform={`translate(${node.x} ${node.y})`}>
              <g className="fill-violet-50 stroke-current dark:fill-violet-950" strokeWidth={2}>
                <Outline node={node} />
              </g>
              <foreignObject x={node.width * 0.16} y="0" width={node.width * 0.68} height={node.height}>
                <div className="flex h-full items-center justify-center text-center text-lg leading-tight break-words text-foreground">
                  <span className="min-w-0 whitespace-pre-wrap">{node.label}</span>
                </div>
              </foreignObject>
            </g>
          ))}
        </svg>
      </div>
    </section>
  );
}
