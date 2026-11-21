import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "../src") } },
  test: { include: [process.env.BENCH ?? "bench/visual.bench.ts"], environment: "node", testTimeout: 3_600_000 },
});
