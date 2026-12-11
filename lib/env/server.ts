import "server-only";

import { z } from "zod";

const serverEnvSchema = z.object({
    SUPABASE_SECRET_KEY: z.string().min(1).optional(),
    GEMINI_API_KEY: z.string().min(1).optional(),
    GEMINI_MODEL: z.string().min(1).optional(),
});

export function getServerEnv() {
    return serverEnvSchema.parse({
        SUPABASE_SECRET_KEY:
            process.env.SUPABASE_SECRET_KEY || undefined,

        GEMINI_API_KEY:
            process.env.GEMINI_API_KEY || undefined,

        GEMINI_MODEL:
            process.env.GEMINI_MODEL || undefined,
    });
}