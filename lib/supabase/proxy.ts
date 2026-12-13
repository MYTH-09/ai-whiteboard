import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getClientEnv } from "@/lib/env/client";
import type { Database } from "@/types/database";

export async function updateSession(request: NextRequest) {
    const env = getClientEnv();

    let supabaseResponse = NextResponse.next({
        request,
    });

    const supabase = createServerClient<Database>(
        env.NEXT_PUBLIC_SUPABASE_URL,
        env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },

                setAll(cookiesToSet, headers) {
                    cookiesToSet.forEach(({ name, value }) => {
                        request.cookies.set(name, value);
                    });

                    supabaseResponse = NextResponse.next({
                        request,
                    });

                    cookiesToSet.forEach(({ name, value, options }) => {
                        supabaseResponse.cookies.set(name, value, options);
                    });

                    if (headers) {
                        Object.entries(headers).forEach(([name, value]) => {
                            supabaseResponse.headers.set(name, value);
                        });
                    }
                },
            },
        },
    );

    const { data, error } = await supabase.auth.getClaims();

    const isAuthenticated = !error && Boolean(data?.claims?.sub);

    const pathname = request.nextUrl.pathname;

    const isProtectedRoute =
        pathname === "/dashboard" ||
        pathname.startsWith("/dashboard/") ||
        pathname === "/boards" ||
        pathname.startsWith("/boards/");

    const isAuthRoute =
        pathname === "/login" ||
        pathname === "/signup";

    function redirectTo(path: string) {
        const url = request.nextUrl.clone();

        url.pathname = path;
        url.search = "";

        const redirectResponse = NextResponse.redirect(url);

        supabaseResponse.cookies.getAll().forEach((cookie) => {
            redirectResponse.cookies.set(cookie);
        });

        for (const header of [
            "cache-control",
            "expires",
            "pragma",
        ]) {
            const value = supabaseResponse.headers.get(header);

            if (value) {
                redirectResponse.headers.set(header, value);
            }
        }

        redirectResponse.headers.set(
            "Cache-Control",
            "private, no-store",
        );

        return redirectResponse;
    }

    if (!isAuthenticated && isProtectedRoute) {
        return redirectTo("/login");
    }

    if (isAuthenticated && (pathname === "/" || isAuthRoute)) {
        return redirectTo("/dashboard");
    }

    return supabaseResponse;
}