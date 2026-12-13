import { LayoutGrid, Minus, Pencil, Plus, Square, Type } from "lucide-react";

export function WhiteboardPreview() {
  return (
    <figure aria-label="Illustrated whiteboard preview with a flowchart, sticky notes and live cursors" className="overflow-hidden rounded-2xl border border-border bg-card shadow-lg shadow-foreground/5">
      <div aria-hidden="true" className="flex h-12 items-center gap-2.5 border-b border-border px-4 text-sm font-medium">
        <LayoutGrid className="size-4 text-muted-foreground" />
        Project kickoff
        <span className="ml-auto flex -space-x-1.5 text-[0.625rem] font-semibold">
          <span className="grid size-6 place-items-center rounded-full border-2 border-card bg-violet-200 text-violet-950">M</span>
          <span className="grid size-6 place-items-center rounded-full border-2 border-card bg-sky-200 text-sky-950">J</span>
        </span>
      </div>
      <div aria-hidden="true" className="relative bg-background">
        <svg viewBox="0 0 720 328" className="block h-auto w-full" focusable="false">
          <defs>
            <pattern id="preview-grid" width="18" height="18" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="1" fill="var(--muted-foreground)" opacity=".28" />
            </pattern>
            <marker id="preview-arrow" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto" markerUnits="userSpaceOnUse">
              <path d="m1 1 5 3-5 3" fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" />
            </marker>
          </defs>
          <path d="M0 0h720v328H0z" fill="url(#preview-grid)" />
          <g fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" markerEnd="url(#preview-arrow)">
            <path d="M276 70v22" />
            <path d="M276 132v24" />
            <path d="M276 222v19H167v22" />
            <path d="M276 222v19h109v22" />
          </g>
          <g stroke="var(--border)" strokeWidth="1.5" fill="var(--card)">
            <rect x="190" y="31" width="172" height="39" rx="20" />
            <rect x="190" y="93" width="172" height="39" rx="8" />
            <path d="m276 157 82 32-82 33-82-33Z" />
            <rect x="97" y="264" width="140" height="38" rx="8" />
            <rect x="315" y="264" width="140" height="38" rx="8" />
          </g>
          <g fill="var(--foreground)" fontSize="16" fontWeight="550" textAnchor="middle" dominantBaseline="middle">
            <text x="276" y="51">Kickoff</text>
            <text x="276" y="113">Gather ideas</text>
            <text x="276" y="190">Ready?</text>
            <text x="167" y="284">Refine</text>
            <text x="385" y="284">Prototype</text>
          </g>
          <g transform="translate(487 63) rotate(-6 58 43)">
            <rect width="116" height="86" rx="5" fill="#fef0b9" />
            <text x="12" y="31" fill="#55451d" fontSize="15" fontWeight="550">
              <tspan x="12">What should</tspan><tspan x="12" dy="21">we test first?</tspan>
            </text>
          </g>
          <g transform="translate(537 161) rotate(5 58 43)">
            <rect width="116" height="86" rx="5" fill="#ddd6fe" />
            <text x="12" y="30" fill="#4c357a" fontSize="15" fontWeight="550">
              <tspan x="12">Show a rough</tspan><tspan x="12" dy="21">prototype</tspan>
            </text>
          </g>
          <g transform="translate(388 83)">
            <path d="M0 0v19l5-5 5 1Z" fill="#7c3aed" stroke="#fff" strokeWidth="1.2" />
            <rect x="9" y="15" width="42" height="22" rx="6" fill="#6d28d9" />
            <text x="30" y="30" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="600">Mia</text>
          </g>
          <g transform="translate(490 235)">
            <path d="M0 0v19l5-5 5 1Z" fill="#0284c7" stroke="#fff" strokeWidth="1.2" />
            <rect x="9" y="15" width="44" height="22" rx="6" fill="#0369a1" />
            <text x="31" y="30" textAnchor="middle" fill="#fff" fontSize="13" fontWeight="600">Jules</text>
          </g>
        </svg>
        <div className="absolute top-4 left-4 hidden flex-col gap-3 rounded-lg border border-border bg-card p-2 text-muted-foreground shadow-sm sm:flex">
          <Pencil className="size-4" />
          <Square className="size-4" />
          <Type className="size-4" />
        </div>
        <div className="absolute right-4 bottom-4 hidden items-center gap-2 rounded-lg border border-border bg-card p-1.5 text-muted-foreground shadow-sm md:flex">
          <Minus className="size-3.5" />
          <span className="text-xs tabular-nums">100%</span>
          <Plus className="size-3.5" />
        </div>
      </div>
    </figure>
  );
}
