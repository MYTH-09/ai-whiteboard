"use client";

import { useFormStatus } from "react-dom";

import {
    ChevronsUpDown,
    LogOut,
    LoaderCircle,
} from "lucide-react";

import { signOut } from "@/app/(auth)/actions";

import {
    Avatar,
    AvatarFallback,
} from "@/components/ui/avatar";

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { Button } from "@/components/ui/button";

function LogoutButton() {
    const { pending } = useFormStatus();

    return (
        <Button
            type="submit"
            variant="ghost"
            disabled={pending}
            className="w-full justify-start gap-2 text-destructive hover:text-destructive"
        >
            {pending ? (
                <LoaderCircle className="size-4 animate-spin" />
            ) : (
                <LogOut className="size-4" />
            )}

            {pending ? "Signing out..." : "Sign out"}
        </Button>
    );
}

export function UserMenu({
    email,
}: {
    email: string;
}) {
    const initial = email.charAt(0).toUpperCase() || "U";

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
  render={
    <Button
      variant="ghost"
      className="h-auto w-full justify-start gap-3 px-2 py-2"
      aria-label="Open account menu"
    />
  }
>
  <Avatar className="size-9">
    <AvatarFallback>
      {initial}
    </AvatarFallback>
  </Avatar>

  <div className="min-w-0 flex-1 text-left">
    <p className="text-sm font-medium">
      My account
    </p>

    <p className="truncate text-xs text-muted-foreground">
      {email}
    </p>
  </div>

  <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
</DropdownMenuTrigger>

            <DropdownMenuContent
  align="end"
  side="top"
  className="w-64"
>
  <DropdownMenuGroup>
    <DropdownMenuLabel className="font-normal">
      <p className="text-sm font-medium">
        Signed in as
      </p>

      <p className="break-all text-xs text-muted-foreground">
        {email}
      </p>
    </DropdownMenuLabel>
  </DropdownMenuGroup>

  <DropdownMenuSeparator />

  <form action={signOut}>
    <LogoutButton />
  </form>
</DropdownMenuContent>
        </DropdownMenu>
    );
}