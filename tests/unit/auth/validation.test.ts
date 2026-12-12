import { describe, expect, it } from "vitest";

import {
    signInSchema,
    signUpSchema,
} from "@/lib/auth/validation";

const validSignUp = {
    email: "alice@example.com",
    password: "SecurePassword123",
    confirmPassword: "SecurePassword123",
};

describe("signUpSchema", () => {
    it("accepts valid registration credentials", () => {
        const result = signUpSchema.safeParse(validSignUp);

        expect(result.success).toBe(true);
    });

    it("normalizes the email address", () => {
        const result = signUpSchema.parse({
            ...validSignUp,
            email: "  ALICE@EXAMPLE.COM  ",
        });

        expect(result.email).toBe("alice@example.com");
    });

    it("rejects an invalid email address", () => {
        const result = signUpSchema.safeParse({
            ...validSignUp,
            email: "invalid-email",
        });

        expect(result.success).toBe(false);
    });

    it("rejects an empty email address", () => {
        const result = signUpSchema.safeParse({
            ...validSignUp,
            email: "",
        });

        expect(result.success).toBe(false);
    });

    it("rejects passwords shorter than 8 characters", () => {
        const result = signUpSchema.safeParse({
            ...validSignUp,
            password: "short",
            confirmPassword: "short",
        });

        expect(result.success).toBe(false);
    });

    it("rejects passwords longer than 72 characters", () => {
        const password = "a".repeat(73);

        const result = signUpSchema.safeParse({
            ...validSignUp,
            password,
            confirmPassword: password,
        });

        expect(result.success).toBe(false);
    });

    it("rejects passwords longer than 72 bytes", () => {
        const password = "é".repeat(37);

        const result = signUpSchema.safeParse({
            ...validSignUp,
            password,
            confirmPassword: password,
        });

        expect(result.success).toBe(false);
    });

    it("rejects mismatched passwords", () => {
        const result = signUpSchema.safeParse({
            ...validSignUp,
            confirmPassword: "DifferentPassword123",
        });

        expect(result.success).toBe(false);
    });

    it("rejects missing form fields", () => {
        const result = signUpSchema.safeParse({
            email: null,
            password: null,
            confirmPassword: null,
        });

        expect(result.success).toBe(false);
    });

    it("preserves intentional password spaces", () => {
        const password = " SecurePassword123 ";

        const result = signUpSchema.parse({
            ...validSignUp,
            password,
            confirmPassword: password,
        });

        expect(result.password).toBe(password);
    });
});

describe("signInSchema", () => {
    it("accepts valid login credentials", () => {
        const result = signInSchema.safeParse({
            email: "alice@example.com",
            password: "SecurePassword123",
        });

        expect(result.success).toBe(true);
    });

    it("rejects invalid email addresses", () => {
        const result = signInSchema.safeParse({
            email: "invalid",
            password: "SecurePassword123",
        });

        expect(result.success).toBe(false);
    });

    it("rejects empty passwords", () => {
        const result = signInSchema.safeParse({
            email: "alice@example.com",
            password: "",
        });

        expect(result.success).toBe(false);
    });

    it("does not enforce signup password length on login", () => {
        const result = signInSchema.safeParse({
            email: "alice@example.com",
            password: "old123",
        });

        expect(result.success).toBe(true);
    });

    it("normalizes the email address", () => {
        const result = signInSchema.parse({
            email: "  ALICE@EXAMPLE.COM  ",
            password: "SecurePassword123",
        });

        expect(result.email).toBe("alice@example.com");
    });
});