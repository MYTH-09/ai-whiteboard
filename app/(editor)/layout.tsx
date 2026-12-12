import type { ReactNode } from "react";

export default function EditorLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex h-dvh min-w-0 flex-col overflow-hidden bg-background">
      {children}
    </main>
  );
}
