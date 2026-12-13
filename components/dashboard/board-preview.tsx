"use client";

import { useTheme } from "next-themes";
import { useState, useSyncExternalStore } from "react";
import { LayoutGrid } from "lucide-react";

const subscribeHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export function BoardPreview({ title, url, darkUrl }: {
  title: string;
  url?: string | null;
  darkUrl?: string;
}) {
  const { resolvedTheme } = useTheme();
  const [failed, setFailed] = useState<string[]>([]);
  // The saved theme is only available in the browser. Hydrate with the same URL as SSR.
  const hydrated = useSyncExternalStore(subscribeHydration, clientSnapshot, serverSnapshot);
  const preferred = hydrated && resolvedTheme === "dark" && darkUrl ? [darkUrl, url] : [url];
  const preview = preferred.find((value) => value && !failed.includes(value));
  if (!preview) {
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
      key={preview}
      src={preview}
      alt={`Preview of ${title}`}
      loading="lazy"
      className="absolute inset-0 size-full object-contain"
      onError={() => setFailed((previous) => [...previous, preview])}
    />
  );
}
