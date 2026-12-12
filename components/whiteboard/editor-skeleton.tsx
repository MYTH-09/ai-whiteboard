import { Skeleton } from "@/components/ui/skeleton";

export function EditorSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading whiteboard"
      className="flex min-h-0 flex-1 flex-col bg-background"
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b bg-card px-4">
        <div className="flex items-center gap-3">
          <Skeleton className="size-8 rounded-md" />
          <Skeleton className="h-5 w-32 sm:w-48" />
        </div>

        <Skeleton className="size-8 rounded-md" />
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <Skeleton className="size-14 rounded-xl" />
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-56" />
      </div>

      <span className="sr-only">Loading your whiteboard...</span>
    </div>
  );
}
