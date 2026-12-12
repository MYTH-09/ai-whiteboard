"use client";

import { useState } from "react";
import { LayoutGrid } from "lucide-react";

export function BoardPreview({ title, url }: { title: string; url?: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string>();
  if (!url || failedUrl === url) {
    return (
      <div className="flex flex-col items-center gap-2">
        <LayoutGrid className="size-8 text-muted-foreground" aria-hidden="true" />
        <span className="text-xs text-muted-foreground">No preview</span>
      </div>
    );
  }

  return (
    // Signed, short-lived URLs load directly from the private bucket.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={`Preview of ${title}`}
      loading="lazy"
      className="absolute inset-0 size-full object-contain"
      onError={() => setFailedUrl(url)}
    />
  );
}
