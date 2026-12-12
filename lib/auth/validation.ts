import { z } from "zod";

const emailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address"))
    .pipe(z.string().max(254, "Email address is too long"));

const passwordSchema = z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .max(72, "Password must not exceed 72 characters")
    .refine(
        (password) => new TextEncoder().encode(password).length <= 72,
        "Password must not exceed 72 bytes",
    );

export const signUpSchema = z
    .object({
        email: emailSchema,
        password: passwordSchema,
        confirmPassword: z.string(),
    })
    .refine(
        (data) => data.password === data.confirmPassword,
        {
            message: "Passwords do not match",
            path: ["confirmPassword"],
        },
    );

export const signInSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, "Password is required"),
});

export type SignUpInput = z.infer<typeof signUpSchema>;

export type SignInInput = z.infer<typeof signInSchema>;