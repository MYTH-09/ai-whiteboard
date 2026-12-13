import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
    plugins: [react(), tsconfigPaths()],

    test: {
        environment: "node",
        maxWorkers: process.env.CI ? 2 : undefined,

        setupFiles: ["./tests/setup.ts"],

        include: ["tests/**/*.test.{ts,tsx}"],

        coverage: {
            provider: "v8",

            reporter: ["text", "html", "lcov", "json-summary"],
            thresholds: { statements: 56, branches: 51, functions: 50, lines: 58 },

            include: [
                "app/**/*.{ts,tsx}",
                "lib/**/*.{ts,tsx}",
                "components/**/*.{ts,tsx}",
                "sync-server/**/*.ts",
                "proxy.ts",
            ],

            exclude: ["**/*.d.ts"],
        },
    },
});