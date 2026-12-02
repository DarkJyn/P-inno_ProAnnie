// @vitest-environment node
/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * three.js chỉ được nạp bằng import() động: gói EduKit phải nhẹ và test jsdom không được chạm three.
 * Duyệt đồ thị import TĨNH bắt đầu từ src/index.ts; không file nào trong đó được import "three".
 */
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../src");
// `import type` / `export type` bị xoá khi biên dịch nên không tính.
const STATIC_IMPORT = /^\s*(?:import|export)\s(?!type\s)[^;]*?from\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']/gm;

function resolveFile(from: string, spec: string): string | null {
  const base = resolve(dirname(from), spec);
  for (const c of [base, `${base}.ts`, `${base}.tsx`, resolve(base, "index.ts"), resolve(base, "index.tsx")]) {
    if (/\.tsx?$/.test(c) && existsSync(c)) return c;
  }
  return null;
}

function walk(entry: string): { files: string[]; three: string[] } {
  const seen = new Set<string>();
  const three: string[] = [];
  const stack = [entry];
  while (stack.length) {
    const file = stack.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(STATIC_IMPORT)) {
      const spec = m[1] ?? m[2]!;
      if (spec === "three" || spec.startsWith("three/")) three.push(file);
      else if (spec.startsWith(".")) {
        const next = resolveFile(file, spec);
        if (next) stack.push(next);
      }
    }
  }
  return { files: [...seen], three };
}

describe("three.js chỉ nạp động", () => {
  it("không file nào kéo tĩnh từ index.ts import three", () => {
    const { files, three } = walk(resolve(SRC, "index.ts"));
    expect(files.length).toBeGreaterThan(20);
    expect(three).toEqual([]);
  });

  it("engine có import three và bộ dò thấy được nó", () => {
    expect(walk(resolve(SRC, "diorama/engine/index.ts")).three.length).toBeGreaterThan(0);
  });
});
