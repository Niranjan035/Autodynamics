import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const pkg = JSON.parse(
  readFileSync(fileURLToPath(new URL("./package.json", import.meta.url)), "utf8"),
) as { version: string };

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  build: {
    target: "es2022",
    sourcemap: false,
    reportCompressedSize: true,
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/tests/setup.ts"],
    css: true,
    restoreMocks: true,
    include: ["src/**/*.test.{ts,tsx}"],
    // Recharts + jsdom renders are slow when suites run in parallel; the
    // default 5 s timeout can expire under load even when assertions are sound.
    testTimeout: 15_000,
    hookTimeout: 15_000,
  },
});
