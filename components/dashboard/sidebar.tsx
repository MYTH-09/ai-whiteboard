"use client";

import Link from "next/link";
import { LayoutGrid } from "lucide-react";

import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Separator } from "@/components/ui/separator";
import { UserMenu } from "./user-menu";

type SidebarProps = {
    email: string;
    onNavigate?: () => void;
};

export function Sidebar({
    email,
    onNavigate,
}: SidebarProps) {
    return (
        <aside className="flex h-full w-64 shrink-0 flex-col border-r bg-card">
            {/* Brand */}

            <div className="flex h-16 items-center px-5">
                <Link
                    href="/dashboard"
                    onClick={onNavigate}
                    className="flex items-center gap-2.5"
                >
                    <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                        <LayoutGrid className="size-4" />
                    </div>

                    <span className="font-semibold tracking-tight">
                        Whiteboard
                    </span>
                </Link>
            </div>

            {/* Navigation */}

            <nav
                aria-label="Workspace navigation"
                className="flex-1 px-3 py-4"
            >
                <p className="mb-3 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Workspace
                </p>

                <Link
                    href="/dashboard"
                    onClick={onNavigate}
                    aria-current="page"
                    className="flex items-center gap-3 rounded-lg bg-accent px-3 py-2.5 text-sm font-medium text-accent-foreground"
                >
                    <LayoutGrid className="size-4" />
                    My boards
                </Link>
            </nav>

            {/* Appearance and account */}

            <div className="space-y-3 p-3">
                <div className="flex items-center justify-between px-3">
                    <span className="text-sm text-muted-foreground">
                        Appearance
                    </span>

                    <ThemeToggle />
                </div>

                <Separator />

                <UserMenu email={email} />
            </div>
        </aside>
    );
}