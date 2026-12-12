"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { getClientEnv } from "@/lib/env/client";

import {
    signUpSchema,
    signInSchema,
} from "@/lib/auth/validation";

import type { AuthActionState } from "@/lib/auth/types";

export async function signUp(
    _previousState: AuthActionState,
    formData: FormData,
): Promise<AuthActionState> {
    const result = signUpSchema.safeParse({
        email: formData.get("email"),
        password: formData.get("password"),
        confirmPassword: formData.get("confirmPassword"),
    });

    if (!result.success) {
        return {
            status: "error",
            message: "Please correct the highlighted fields.",
            fieldErrors: result.error.flatten().fieldErrors,
        };
    }

    const { email, password } = result.data;

    const supabase = await createClient();
    const env = getClientEnv();

    const confirmationUrl = new URL(
        "/auth/confirm",
        env.NEXT_PUBLIC_APP_URL,
    );

    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            emailRedirectTo: confirmationUrl.toString(),
        },
    });

    if (error) {
        if (
            error.code === "over_email_send_rate_limit" ||
            error.code === "over_request_rate_limit"
        ) {
            return {
                status: "error",
                message: "Too many requests. Please try again later.",
            };
        }

        return {
            status: "error",
            message: "Unable to create account. Please try again.",
        };
    }

    if (data.session) {
        revalidatePath("/", "layout");
        redirect("/dashboard");
    }

    return {
        status: "success",
        message:
            "If registration is available for this email, you will receive a confirmation link. Please check your inbox.",
    };
}

export async function signIn(
    _previousState: AuthActionState,
    formData: FormData,
): Promise<AuthActionState> {
    const result = signInSchema.safeParse({
        email: formData.get("email"),
        password: formData.get("password"),
    });

    if (!result.success) {
        return {
            status: "error",
            message: "Please correct the highlighted fields.",
            fieldErrors: result.error.flatten().fieldErrors,
        };
    }

    const { email, password } = result.data;

    const supabase = await createClient();

    const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
    });

    if (error) {
        if (error.code === "over_request_rate_limit") {
            return {
                status: "error",
                message: "Too many login attempts. Please try again later.",
            };
        }

        return {
            status: "error",
            message:
                "Unable to sign in. Check your credentials and confirm your email.",
        };
    }

    revalidatePath("/", "layout");

    redirect("/dashboard");
}

export async function signOut(): Promise<void> {
    const supabase = await createClient();

    const { error } = await supabase.auth.signOut({
        scope: "local",
    });

    if (error) {
        throw new Error("Unable to sign out. Please try again.");
    }

    revalidatePath("/", "layout");

    redirect("/login");
}