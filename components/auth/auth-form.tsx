"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
    CircleAlert,
    LoaderCircle,
    MailCheck,
} from "lucide-react";

import { signIn, signUp } from "@/app/(auth)/actions";
import { initialAuthState } from "@/lib/auth/types";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

import {
    Alert,
    AlertDescription,
} from "@/components/ui/alert";

import { PasswordInput } from "./password-input";
import { FieldError } from "./field-error";

type AuthFormProps = {
    mode: "login" | "signup";
};

export function AuthForm({ mode }: AuthFormProps) {
    const isSignup = mode === "signup";

    const action = isSignup ? signUp : signIn;

    const [state, formAction, isPending] = useActionState(
        action,
        initialAuthState,
    );

    const emailErrors = state.fieldErrors?.email;
    const passwordErrors = state.fieldErrors?.password;
    const confirmPasswordErrors =
        state.fieldErrors?.confirmPassword;

    if (isSignup && state.status === "success") {
        return (
            <Card className="gap-5 rounded-xl shadow-sm">
                <CardHeader className="text-center">
                    <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-muted">
                        <MailCheck
                            size={28}
                            aria-hidden="true"
                        />
                    </div>

                    <CardTitle className="text-2xl tracking-tight">
                        Check your inbox
                    </CardTitle>

                    <CardDescription
                        role="status"
                        className="leading-relaxed"
                    >
                        {state.message ||
                            "Check your email for a confirmation link."}
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <p className="text-center text-xs leading-relaxed text-muted-foreground">
                        Open the confirmation link in the same
                        browser you used to register.
                    </p>
                </CardContent>

                <CardFooter>
                    <Link
                        href="/login"
                        className="flex h-11 w-full items-center justify-center rounded-lg bg-primary text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
                    >
                        Back to sign in
                    </Link>
                </CardFooter>
            </Card>
        );
    }

    return (
        <Card className="gap-6 rounded-xl shadow-sm">
            <CardHeader>
                <CardTitle className="text-2xl tracking-tight">
                    {isSignup
                        ? "Create your account"
                        : "Welcome back"}
                </CardTitle>

                <CardDescription>
                    {isSignup
                        ? "Start turning your ideas into something visual."
                        : "Sign in to continue to your workspace."}
                </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
                {state.status === "error" && state.message && (
                    <Alert variant="destructive">
                        <CircleAlert size={16} />

                        <AlertDescription>
                            {state.message}
                        </AlertDescription>
                    </Alert>
                )}

                <form
                    action={formAction}
                    className="space-y-4"
                    aria-busy={isPending}
                >
                    {/* Email */}

                    <div className="space-y-2">
                        <Label htmlFor="email">
                            Email address
                        </Label>

                        <Input
                            id="email"
                            name="email"
                            type="email"
                            placeholder="you@example.com"
                            autoComplete="email"
                            maxLength={254}
                            required
                            disabled={isPending}
                            aria-invalid={Boolean(emailErrors?.length)}
                            aria-describedby={
                                emailErrors?.length
                                    ? "email-error"
                                    : undefined
                            }
                            className="h-11"
                        />

                        <FieldError
                            id="email-error"
                            errors={emailErrors}
                        />
                    </div>

                    {/* Password */}

                    <div className="space-y-2">
                        <Label htmlFor="password">
                            Password
                        </Label>

                        <PasswordInput
                            id="password"
                            name="password"
                            placeholder="Enter your password"
                            autoComplete={
                                isSignup
                                    ? "new-password"
                                    : "current-password"
                            }
                            minLength={isSignup ? 8 : undefined}
                            maxLength={isSignup ? 72 : undefined}
                            required
                            disabled={isPending}
                            aria-invalid={Boolean(
                                passwordErrors?.length,
                            )}
                            aria-describedby={
                                passwordErrors?.length
                                    ? "password-error"
                                    : undefined
                            }
                        />

                        <FieldError
                            id="password-error"
                            errors={passwordErrors}
                        />
                    </div>

                    {/* Confirm password — signup only */}

                    {isSignup && (
                        <div className="space-y-2">
                            <Label htmlFor="confirmPassword">
                                Confirm password
                            </Label>

                            <PasswordInput
                                id="confirmPassword"
                                name="confirmPassword"
                                placeholder="Confirm your password"
                                autoComplete="new-password"
                                minLength={8}
                                maxLength={72}
                                required
                                disabled={isPending}
                                aria-invalid={Boolean(
                                    confirmPasswordErrors?.length,
                                )}
                                aria-describedby={
                                    confirmPasswordErrors?.length
                                        ? "confirm-password-error password-hint"
                                        : "password-hint"
                                }
                            />

                            <FieldError
                                id="confirm-password-error"
                                errors={confirmPasswordErrors}
                            />

                            <p
                                id="password-hint"
                                className="text-xs text-muted-foreground"
                            >
                                Use at least 8 characters.
                            </p>
                        </div>
                    )}

                    {/* Submit button */}

                    <Button
                        type="submit"
                        disabled={isPending}
                        className="h-11 w-full"
                    >
                        {isPending && (
                            <LoaderCircle
                                size={16}
                                className="animate-spin"
                                aria-hidden="true"
                            />
                        )}

                        {isPending
                            ? isSignup
                                ? "Creating account..."
                                : "Signing in..."
                            : isSignup
                                ? "Create account"
                                : "Sign in"}
                    </Button>
                </form>
            </CardContent>

            <CardFooter className="justify-center">
                <p className="text-center text-sm text-muted-foreground">
                    {isSignup
                        ? "Already have an account? "
                        : "Don't have an account? "}

                    <Link
                        href={isSignup ? "/login" : "/signup"}
                        className="font-medium text-foreground underline-offset-4 hover:underline"
                    >
                        {isSignup ? "Sign in" : "Sign up"}
                    </Link>
                </p>
            </CardFooter>
        </Card>
    );
}