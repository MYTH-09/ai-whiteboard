import type { ReactNode } from "react";

import Link from "next/link";
import { LayoutGrid } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

type BoardCardProps = {
  id: string;
  title: string;
  updatedAt: string;
  thumbnailUrl?: string | null;
  actions?: ReactNode;
};

export function BoardCard({
  id,
  title,
  updatedAt,
  thumbnailUrl,
  actions,
}: BoardCardProps) {
  const formattedDate = new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(updatedAt));

  return (
    <div className="relative min-w-0">
      <Link
        href={`/boards/${id}`}
        className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Card className="gap-0 overflow-hidden p-0 shadow-none transition-colors hover:border-ring">
          <div className="relative flex aspect-video items-center justify-center overflow-hidden border-b bg-muted">
            {thumbnailUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={thumbnailUrl}
                alt={`Preview of ${title}`}
                loading="lazy"
                className="absolute inset-0 size-full object-contain"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <LayoutGrid
                  className="size-8 opacity-40"
                  aria-hidden="true"
                />

                <span className="text-xs">No preview</span>
              </div>
            )}
          </div>

          <CardContent className={`space-y-1 p-4 ${actions ? "pr-12" : ""}`}>
            <h2 className="truncate text-sm font-medium">{title}</h2>

            <p className="text-xs text-muted-foreground">
              Edited {formattedDate}
            </p>
          </CardContent>
        </Card>
      </Link>

      {actions && (
        <div className="absolute bottom-4 right-3 z-10">{actions}</div>
      )}
    </div>
  );
}
