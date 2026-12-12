"use client";

import { useState } from "react";
import type { ReactNode } from "react";

import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";

import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
    SheetTrigger,
} from "@/components/ui/sheet";

import { Sidebar } from "./sidebar";

type WorkspaceShellProps = {
    email: string;
    children: ReactNode;
};

export function WorkspaceShell({
    email,
    children,
}: WorkspaceShellProps) {
    const [mobileMenuOpen, setMobileMenuOpen] =
        useState(false);

    return (
        <div className="min-h-dvh bg-background">
            {/* Desktop sidebar */}

            <div className="fixed inset-y-0 left-0 z-30 hidden md:block">
                <Sidebar email={email} />
            </div>

            {/* Main workspace */}

            <div className="min-h-dvh md:pl-64">
                {/* Mobile header */}

                <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background px-4 md:hidden">
                    <Sheet
                        open={mobileMenuOpen}
                        onOpenChange={setMobileMenuOpen}
                    >
                        <SheetTrigger
                            render={
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Open navigation"
                                />
                            }
                        >
                            <Menu className="size-5" />
                        </SheetTrigger> 

                        <SheetContent
                            side="left"
                            className="w-64 gap-0 p-0"
                        >
                            <SheetHeader className="sr-only">
                                <SheetTitle>
                                    Workspace navigation
                                </SheetTitle>

                                <SheetDescription>
                                    Navigate your whiteboard workspace.
                                </SheetDescription>
                            </SheetHeader>

                            <Sidebar
                                email={email}
                                onNavigate={() =>
                                    setMobileMenuOpen(false)
                                }
                            />
                        </SheetContent>
                    </Sheet>

                    <span className="font-semibold">
                        Whiteboard
                    </span>
                </header>

                <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
                    {children}
                </main>
            </div>
        </div>
    );
}