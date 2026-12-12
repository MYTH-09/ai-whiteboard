"use client";

import { Moon, Sun, Monitor } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ThemeToggle() {
    const { setTheme } = useTheme();

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Change appearance"
                    />
                }
            >
                <Sun
                    className="size-4 dark:hidden"
                    aria-hidden="true"
                />

                <Moon
                    className="hidden size-4 dark:block"
                    aria-hidden="true"
                />
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end">
                <DropdownMenuItem
                    onClick={() => setTheme("light")}
                >
                    <Sun className="size-4" />
                    Light
                </DropdownMenuItem>

                <DropdownMenuItem
                    onClick={() => setTheme("dark")}
                >
                    <Moon className="size-4" />
                    Dark
                </DropdownMenuItem>

                <DropdownMenuItem
                    onClick={() => setTheme("system")}
                >
                    <Monitor className="size-4" />
                    System
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}