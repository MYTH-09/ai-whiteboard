"use client";

import { useTransition } from "react";

import { ArrowLeft, CircleAlert, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button, buttonVariants } from "@/components/ui/button";

export default function BoardErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-background px-6 py-12 text-center">
      <div className="mb-5 flex size-16 items-center justify-center rounded-xl bg-destructive/10">
        <CircleAlert className="size-7 text-destructive" aria-hidden="true" />
      </div>

      <h1 className="text-2xl font-semibold tracking-tight">
        Unable to load board
      </h1>

      <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">
        Something went wrong while loading your whiteboard. Please try again.
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/dashboard"
          className={buttonVariants({
            variant: "outline",
          })}
        >
          <ArrowLeft className="size-4" />
          Dashboard
        </Link>

        <Button type="button" disabled={isPending} onClick={retry}>
          <RefreshCw
            className={`size-4 ${isPending ? "animate-spin" : ""}`}
          />
          {isPending ? "Retrying..." : "Try again"}
        </Button>
      </div>
    </div>
  );
}
