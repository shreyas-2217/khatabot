import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  resolve: {
    alias: { "@": root },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["lib/**/*.ts", "mcp/**/*.ts"],
      exclude: ["lib/db/client.ts", "mcp/server.ts"],
      thresholds: {
        "lib/parser/**": { lines: 80, functions: 80, branches: 75, statements: 80 },
        "lib/dashboard/token.ts": { lines: 90, functions: 90, branches: 85, statements: 90 },
        "lib/summary/**": { lines: 80, functions: 80, branches: 75, statements: 80 },
      },
    },
  },
});
