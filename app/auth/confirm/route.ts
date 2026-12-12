import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { getClientEnv } from "@/lib/env/client";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");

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

  let destination = errorUrl;

  if (code) {
    const supabase = await createClient();

    const { error } =
      await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      destination = successUrl;
    }
  }

  const response = NextResponse.redirect(destination);

  response.headers.set(
    "Cache-Control",
    "private, no-store",
  );

  return response;
}