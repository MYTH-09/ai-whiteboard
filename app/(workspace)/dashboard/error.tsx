"use client";

import { useTransition } from "react";

import { CircleAlert, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";

export default function DashboardError({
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
    <div className="flex min-h-80 flex-col items-center justify-center rounded-xl border bg-card px-6 py-12 text-center">
      <div className="mb-5 flex size-14 items-center justify-center rounded-xl bg-destructive/10">
        <CircleAlert className="size-6 text-destructive" />
      </div>

      <h2 className="text-lg font-semibold">Unable to load your boards</h2>

      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
        Something went wrong while loading your workspace. Please try again.
      </p>

      <Button
        variant="outline"
        className="mt-6"
        disabled={isPending}
        onClick={retry}
      >
        <RefreshCw className={`size-4 ${isPending ? "animate-spin" : ""}`} />
        {isPending ? "Retrying..." : "Try again"}
      </Button>
    </div>
  );
}
