import { describe, expect, it } from "vitest";

import { GET } from "@/app/api/health/route";

describe("Health endpoint", () => {
    it("returns HTTP 200", async () => {
        const response = await GET();

        expect(response.status).toBe(200);
    });

    it("returns the expected service information", async () => {
        const response = await GET();
        const body = await response.json();

        expect(body).toEqual({
            status: "ok",
            service: "ai-whiteboard",
        });
    });

    it("returns JSON content", async () => {
        const response = await GET();

        expect(response.headers.get("content-type")).toContain(
            "application/json",
        );
    });
});