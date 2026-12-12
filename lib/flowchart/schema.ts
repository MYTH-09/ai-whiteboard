import { z } from "zod";

export const flowchartLimits = {
  nodes: 30,
  edges: 60,
  title: 100,
  nodeLabel: 120,
  edgeLabel: 48,
  id: 48,
} as const;

export const nodeTypes = ["start", "process", "decision", "input_output", "end"] as const;

const nodeId = z.string().max(flowchartLimits.id).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/);
const label = (limit: number) => z.string().max(limit).trim().min(1);

const node = z.strictObject({
  id: nodeId,
  type: z.enum(nodeTypes),
  label: label(flowchartLimits.nodeLabel),
});

const edge = z.strictObject({
  source: nodeId,
  target: nodeId,
  label: label(flowchartLimits.edgeLabel).optional(),
});

export const flowchartSchema = z.strictObject({
  title: label(flowchartLimits.title),
  nodes: z.array(node).min(1).max(flowchartLimits.nodes),
  edges: z.array(edge).max(flowchartLimits.edges),
}).superRefine(({ nodes, edges }, context) => {
  const ids = new Set<string>();
  nodes.forEach(({ id }, index) => {
    if (ids.has(id)) context.addIssue({
      code: "custom", path: ["nodes", index, "id"], message: "Duplicate node ID.",
    });
    ids.add(id);
  });

  const seen = new Set<string>();
  edges.forEach(({ source, target, label }, index) => {
    for (const [field, id] of [["source", source], ["target", target]] as const) {
      if (!ids.has(id)) context.addIssue({
        code: "custom", path: ["edges", index, field], message: "Unknown node ID.",
      });
    }
    const key = JSON.stringify([source, target, label]);
    if (seen.has(key)) context.addIssue({
      code: "custom", path: ["edges", index], message: "Duplicate directed edge.",
    });
    seen.add(key);
  });
});

export type Flowchart = z.infer<typeof flowchartSchema>;
