// @vitest-environment node
/** Hướng phụ thuộc: gói dùng lõi; lõi không nhập gói; gói không nhập gói khác. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const SRC = fileURLToPath(new URL("../../src", import.meta.url));
const files = fs.readdirSync(SRC, { recursive: true, encoding: "utf8" }).map((f) => f.replaceAll("\\", "/")).filter((f) => /\.tsx?$/.test(f));
const packs = fs.readdirSync(path.join(SRC, "packs"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

/** Mọi đường nhập của một file, đổi về đường tính từ src; typeOnly = biến mất khi chạy. */
function importsOf(file: string) {
  const code = fs.readFileSync(path.join(SRC, file), "utf8");
  return [...code.matchAll(/(?:^\s*(?:import|export)\b([^;'"]*?)\bfrom\s*|^\s*import\s+|\bimport\(\s*)["']([^"']+)["']/gm)].map((m) => {
    const spec = m[2]!;
    const to = spec.startsWith(".") ? path.posix.join(path.posix.dirname(file), spec) : spec.replace(/^@\//, "");
    return { to, typeOnly: /^\s*type\b/.test(m[1] ?? "") };
  });
}
const packOf = (p: string) => packs.find((name) => p === `packs/${name}` || p.startsWith(`packs/${name}/`));
const bad = (pick: (file: string) => boolean, forbidden: (file: string, i: ReturnType<typeof importsOf>[number]) => boolean) =>
  files.filter(pick).flatMap((f) => importsOf(f).filter((i) => forbidden(f, i)).map((i) => `${f} → ${i.to}`));

it("có gói để kiểm", () => expect(packs).toContain("nature"));
it("ngoài src/packs không ai nhập thẳng một gói", () => expect(bad((f) => !f.startsWith("packs/"), (_f, i) => !!packOf(i.to))).toEqual([]));
it("gói không nhập gói khác", () => expect(bad((f) => !!packOf(f), (f, i) => !!packOf(i.to) && packOf(i.to) !== packOf(f))).toEqual([]));
it("index của gói chạy được trên máy chủ: không nhập three hay @/world khi chạy", () =>
  expect(bad((f) => /^packs\/[^/]+\/index\.ts$/.test(f), (_f, i) => !i.typeOnly && /^(three($|\/)|world\/)/.test(i.to))).toEqual([]));
