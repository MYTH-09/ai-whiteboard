import { LayoutGrid } from "lucide-react";

import type { ReactNode } from "react";

export function EmptyState({
    action,
}: {
    action?: ReactNode;
}) {
    return (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-dashed bg-card px-6 py-12 text-center">
            <div className="mb-5 flex size-14 items-center justify-center rounded-xl bg-muted">
                <LayoutGrid
                    className="size-6 text-muted-foreground"
                    aria-hidden="true"
                />
            </div>

            <h2 className="text-lg font-semibold">
                Create your first board
            </h2>

            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                A space for your ideas, diagrams and
                brainstorming. Start with a blank canvas
                and make it your own.
            </p>

            {action && (
                <div className="mt-6">
                    {action}
                </div>
            )}
        </div>
    );
}