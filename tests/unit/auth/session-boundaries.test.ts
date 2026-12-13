import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { GET as confirm } from "@/app/auth/confirm/route";

const mocks = vi.hoisted(() => ({ getClaims: vi.fn(), exchangeCode: vi.fn(), refreshCookie: "" }));
vi.mock("@/lib/env/client", () => ({ getClientEnv: () => ({
  NEXT_PUBLIC_APP_URL: "https://board.example.test",
  NEXT_PUBLIC_SUPABASE_URL: "https://supabase.example.test",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture",
}) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: mocks.exchangeCode } }),
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, options: {
    cookies: { setAll: (cookies: { name: string; value: string; options: { path: string } }[], headers: Record<string, string>) => void },
  }) => ({
    auth: { getClaims: async () => {
      if (mocks.refreshCookie) options.cookies.setAll([
        { name: "session", value: mocks.refreshCookie, options: { path: "/" } },
      ], { "cache-control": "private, no-store", expires: "0", "x-private": "internal" });
      return mocks.getClaims();
    } },
  }),
}));

const request = (path: string) => new NextRequest(`https://board.example.test${path}`);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.refreshCookie = "";
  mocks.getClaims.mockResolvedValue({ data: null, error: null });
});

it.each(["/dashboard", "/boards/example"])("redirects a signed-out visit from %s without forwarding its query", async (path) => {
  const response = await updateSession(request(`${path}?private=value`));
  expect(response.headers.get("location")).toBe("https://board.example.test/login");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});

it("keeps refreshed cookies on an authenticated redirect and omits unlisted headers", async () => {
  mocks.getClaims.mockResolvedValue({ data: { claims: { sub: "verified-user" } }, error: null });
  mocks.refreshCookie = "refreshed";
  const response = await updateSession(request("/login"));
  expect(response.headers.get("location")).toBe("https://board.example.test/dashboard");
  expect(response.cookies.get("session")?.value).toBe("refreshed");
  expect(response.headers.get("expires")).toBe("0");
  expect(response.headers.has("x-private")).toBe(false);
});

it("disregards claims returned alongside a verification error", async () => {
  mocks.getClaims.mockResolvedValue({ data: { claims: { sub: "unverified" } }, error: new Error("Invalid") });
  const response = await updateSession(request("/dashboard"));
  expect(response.headers.get("location")).toBe("https://board.example.test/login");
});

it("exchanges a confirmation code and redirects only to the configured origin", async () => {
  mocks.exchangeCode.mockResolvedValue({ error: null });
  const response = await confirm(request("/auth/confirm?code=fixture&next=https://elsewhere.example"));
  expect(mocks.exchangeCode).toHaveBeenCalledWith("fixture");
  expect(response.headers.get("location")).toBe("https://board.example.test/dashboard");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});

it("handles absent and invalid confirmation codes without exposing provider details", async () => {
  const missing = await confirm(request("/auth/confirm"));
  expect(mocks.exchangeCode).not.toHaveBeenCalled();
  mocks.exchangeCode.mockResolvedValue({ error: new Error("private provider response") });
  const invalid = await confirm(request("/auth/confirm?code=invalid"));
  const location = "https://board.example.test/login?error=confirmation_failed";
  expect(missing.headers.get("location")).toBe(location);
  expect(invalid.headers.get("location")).toBe(location);
});
