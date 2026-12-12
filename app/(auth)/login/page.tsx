import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthForm } from "@/components/auth/auth-form";
import { ConfirmationError } from "@/components/auth/confirmation-error";

export const metadata: Metadata = {
    title: "Sign in | AI Whiteboard",
    description: "Sign in to your whiteboard workspace.",
};

export default function LoginPage() {
    return (
        <>
            <Suspense fallback={null}>
                <ConfirmationError />
            </Suspense>

            <AuthForm mode="login" />
        </>
    );
}