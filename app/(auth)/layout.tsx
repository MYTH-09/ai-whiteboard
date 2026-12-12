import type { ReactNode } from "react";
import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export default function AuthLayout({
    children,
}: {
    children: ReactNode;
}) {
    return (
        <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-12">
            <div className="absolute right-4 top-4">
                <ThemeToggle />
            </div>
            <div className="w-full max-w-sm">
                <Link
                    href="/"
                    className="mb-8 flex items-center justify-center gap-2.5"
                >
                    <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                        <LayoutGrid size={20} />
                    </div>

                    <span className="text-xl font-semibold tracking-tight">
                        Whiteboard
                    </span>
                </Link>

                {children}

                <p className="mt-6 text-center text-xs text-muted-foreground">
                    Think visually. Build together.
                </p>
            </div>
        </main>
    );
}