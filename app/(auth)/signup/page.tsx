import type { Metadata } from "next";

import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = {
    title: "Create account | AI Whiteboard",
    description: "Create your AI Whiteboard account.",
};

export default function SignupPage() {
    return <AuthForm mode="signup" />;
}