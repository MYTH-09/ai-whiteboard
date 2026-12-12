import Link from "next/link";
import { ArrowLeft, FileQuestion } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

export default function BoardNotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-background px-6 py-12 text-center">
      <div className="mb-5 flex size-16 items-center justify-center rounded-xl border bg-card">
        <FileQuestion
          className="size-7 text-muted-foreground"
          aria-hidden="true"
        />
      </div>

      <span className="mb-2 text-xs font-medium tracking-widest text-muted-foreground">
        404
      </span>

      <h1 className="text-2xl font-semibold tracking-tight">Board not found</h1>

      <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
        This board may have been deleted, or you may not have permission to
        access it.
      </p>

      <Link
        href="/dashboard"
        className={buttonVariants({
          className: "mt-6",
        })}
      >
        <ArrowLeft className="size-4" />
        Back to dashboard
      </Link>
    </div>
  );
}
