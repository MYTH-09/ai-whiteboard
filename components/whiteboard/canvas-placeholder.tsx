import { LayoutGrid } from "lucide-react";

export function CanvasPlaceholder() {
  return (
    <div className="relative flex size-full items-center justify-center overflow-hidden bg-background">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "radial-gradient(var(--muted-foreground) 0.7px, transparent 0.7px)",
          backgroundSize: "24px 24px",
        }}
      />

      <div className="relative flex max-w-sm flex-col items-center px-6 text-center">
        <div className="mb-5 flex size-14 items-center justify-center rounded-xl border bg-card shadow-sm">
          <LayoutGrid
            className="size-6 text-muted-foreground"
            aria-hidden="true"
          />
        </div>

        <h2 className="text-lg font-semibold tracking-tight">
          Your canvas awaits
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          The whiteboard engine will be integrated in the next milestone.
        </p>
      </div>
    </div>
  );
}
