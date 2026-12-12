"use client";

import { useState } from "react";
import type { ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PasswordInputProps = Omit<
    ComponentProps<typeof Input>,
    "type"
>;

export function PasswordInput({
    className,
    disabled,
    ...props
}: PasswordInputProps) {
    const [visible, setVisible] = useState(false);

    return (
        <div className="relative">
            <Input
                {...props}
                type={visible ? "text" : "password"}
                disabled={disabled}
                className={cn("h-11 pr-11", className)}
            />

            <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={disabled}
                onClick={() => setVisible((previous) => !previous)}
                aria-label={
                    visible ? "Hide password" : "Show password"
                }
                className="absolute inset-y-0 right-0 h-full w-11 text-muted-foreground hover:bg-transparent hover:text-foreground"
            >
                {visible ? (
                    <EyeOff size={17} aria-hidden="true" />
                ) : (
                    <Eye size={17} aria-hidden="true" />
                )}
            </Button>
        </div>
    );
}