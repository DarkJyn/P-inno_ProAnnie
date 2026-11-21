import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    // Mặc định jsdom (test React của app); test thuần/route có thể đặt `// @vitest-environment node`.
    environment: "jsdom",
    include: ["test/**/*.test.{ts,tsx}"],
  },
});
