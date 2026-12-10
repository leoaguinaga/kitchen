import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const raiz = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@": raiz,
      "server-only": path.resolve(raiz, "node_modules/server-only/empty.js"),
    },
  },
  test: {
    environment: "node",
    include: [
      "shared/**/*.test.ts",
      "features/**/{domain,application,infrastructure,api}/**/*.test.ts",
    ],
    exclude: ["node_modules", ".next", "shared/db/generated"],
  },
});
