import { defineConfig } from "vitest/config";

/** Xuất bảng tranh ra PNG để soát bằng mắt (không phải test). Xem sheet.render.tsx. */
export default defineConfig({
  test: { include: ["scripts/*.render.tsx"], environment: "node" },
});
