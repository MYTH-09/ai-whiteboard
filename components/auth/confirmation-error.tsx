"use client";

import { useSearchParams } from "next/navigation";
import { CircleAlert } from "lucide-react";

import {
    Alert,
    AlertTitle,
    AlertDescription,
} from "@/components/ui/alert";

export function ConfirmationError() {
    const searchParams = useSearchParams();

    const error = searchParams.get("error");

    if (error !== "confirmation_failed") {
        return null;
    }

    return (
        <Alert
            variant="destructive"
            className="mb-4"
        >
            <CircleAlert size={16} />

            <AlertTitle>
                Email confirmation unsuccessful
            </AlertTitle>

            <AlertDescription>
                The confirmation link may have expired or
                been opened in a different browser. If your
                email is already verified, try signing in.
            </AlertDescription>
        </Alert>
    );
}