import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
    plugins: [react(), tsconfigPaths()],

    test: {
        environment: "node",

        setupFiles: ["./tests/setup.ts"],

        include: ["tests/**/*.test.{ts,tsx}"],

        coverage: {
            provider: "v8",

            reporter: ["text", "html", "lcov"],

            include: [
                "app/**/*.{ts,tsx}",
                "lib/**/*.{ts,tsx}",
                "components/**/*.{ts,tsx}",
            ],

            exclude: ["**/*.d.ts"],
        },
    },
});