import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { getClientEnv } from "@/lib/env/client";

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;

    const tokenHash = searchParams.get("token_hash");
    const type = searchParams.get("type");

    const env = getClientEnv();

    const successUrl = new URL(
        "/dashboard",
        env.NEXT_PUBLIC_APP_URL,
    );

    const errorUrl = new URL(
        "/login",
        env.NEXT_PUBLIC_APP_URL,
    );

    errorUrl.searchParams.set(
        "error",
        "confirmation_failed",
    );

    if (!tokenHash || type !== "email") {
        const response = NextResponse.redirect(errorUrl);

        response.headers.set(
            "Cache-Control",
            "private, no-store",
        );

        return response;
    }

    const supabase = await createClient();

    const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: "email",
    });

    const response = NextResponse.redirect(
        error ? errorUrl : successUrl,
    );

    response.headers.set(
        "Cache-Control",
        "private, no-store",
    );

    return response;
}