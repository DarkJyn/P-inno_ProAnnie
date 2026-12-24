// @vitest-environment node
/// <reference types="node" />
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/** "@proannie/edukit/stage" phải thuần: duyệt đồ thị import tĩnh từ src/stage/index.ts. */
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../src");
const IMPORT = /^\s*(?:import|export)\s(?!type\s)[^;]*?from\s*["']([^"']+)["']|^\s*import\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']/gm;

function walk(entry: string) {
  const files = new Set<string>();
  const packages = new Set<string>();
  const stack = [entry];
  while (stack.length) {
    const file = stack.pop()!;
    if (files.has(file)) continue;
    files.add(file);
    for (const m of readFileSync(file, "utf8").matchAll(IMPORT)) {
      const spec = m[1] ?? m[2] ?? m[3]!;
      if (!spec.startsWith(".")) {
        packages.add(spec);
        continue;
      }
      const base = resolve(dirname(file), spec);
      const next = [`${base}.ts`, `${base}.tsx`, resolve(base, "index.ts")].find((c) => existsSync(c));
      expect(next, `${file} → ${spec}`).toBeDefined();
      stack.push(next!);
    }
  }
  return { files: [...files], packages: [...packages] };
}

describe("subpath ./stage", () => {
  it("không kéo theo React, three, OpenUI hay gói ngoài nào", () => {
    const { files, packages } = walk(resolve(SRC, "stage/index.ts"));
    expect(files.length).toBeGreaterThanOrEqual(6);
    expect(packages).toEqual([]);
    expect(files.filter((f) => f.endsWith(".tsx"))).toEqual([]);
  });
});
