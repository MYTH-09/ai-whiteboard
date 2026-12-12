import type { ReactNode } from "react";

import Link from "next/link";
import { BoardPreview } from "./board-preview";

import { Card, CardContent } from "@/components/ui/card";

type BoardCardProps = {
  id: string;
  title: string;
  updatedAt: string;
  thumbnailUrl?: string | null;
  darkThumbnailUrl?: string;
  role?: "editor" | "viewer";
  actions?: ReactNode;
};

export function BoardCard({
  id,
  title,
  updatedAt,
  thumbnailUrl,
  darkThumbnailUrl,
  actions,
  role,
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
            <BoardPreview title={title} url={thumbnailUrl} darkUrl={darkThumbnailUrl} />
          </div>

          <CardContent className={`space-y-1 p-4 ${actions ? "pr-12" : ""}`}>
            <div className="flex items-center gap-2">
              <h2 className="min-w-0 flex-1 truncate text-sm font-medium">{title}</h2>
              {role && <span className="rounded border px-1.5 py-0.5 text-xs text-muted-foreground">
                {role === "editor" ? "Editor" : "Viewer"}
              </span>}
            </div>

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
