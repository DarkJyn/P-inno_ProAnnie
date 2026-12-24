/**
 * Mô hình giấy trên bàn học được dựng từ tranh SVG của EduKit, tính sẵn vào hai file:
 *   src/world/desk/paperArt.generated.ts  (đường cắt từng lớp, nạp động)
 *   src/world/desk/paperBox.generated.ts  (kích thước, nhỏ, nạp cùng thư viện đồ vật)
 * Test này giữ chúng khớp với tranh. Cập nhật:
 *   UPDATE_PAPER_ART=1 npx vitest run test/world/desk-paper-art.test.tsx   (trong apps/web)
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PICTURE_KEYS, PictureGlyph } from "@proannie/edukit";
import { CREATURES } from "@/world/desk/props/creatures";
import { GARDEN } from "@/world/desk/props/garden";
import { buildPaper } from "@/world/desk/props/paper";
import { PAPER_COLORS } from "@/world/desk/props/paperColors";
import { THINGS } from "@/world/desk/props/things";
import { drawPaper, type Drawn } from "./paperArtGen";

const DIR = path.resolve(process.cwd(), "src/world/desk");
const sculpted = new Set([...Object.keys(CREATURES), ...Object.keys(GARDEN), ...Object.keys(THINGS)]);
const keys = PICTURE_KEYS.filter((k) => !sculpted.has(k)).sort();
const HEAD = `/* eslint-disable */
// SINH TỰ ĐỘNG từ tranh SVG của @proannie/edukit — KHÔNG sửa tay. Xem test/world/desk-paper-art.test.tsx để cập nhật.
`;

const triangles = (d: Drawn) => buildPaper(d.art, 1).index!.count / 3;
function draw(k: string): Drawn {
  const svg = renderToStaticMarkup(<PictureGlyph name={k as (typeof PICTURE_KEYS)[number]} />);
  let d = drawPaper(svg);
  for (const coarse of [1.6, 2.4]) if (triangles(d) > 4000) d = drawPaper(svg, coarse);
  return d;
}
const drawn: Record<string, Drawn> = Object.fromEntries(keys.map((k) => [k, draw(k)]));

function renderArt(): string {
  return `${HEAD}import type { PaperArt } from "./props/paperFormat";

export const PAPER_ART: Record<string, PaperArt> = {
${keys.map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(drawn[k]!.art)},`).join("\n")}
};
`;
}

function renderBox(): string {
  const rows = keys.map((k) => {
    const g = buildPaper(drawn[k]!.art, 1);
    const s = g.boundingBox!.getSize(new THREE.Vector3());
    return `  ${JSON.stringify(k)}: [${[s.x, s.y, s.z].map((v) => +v.toFixed(3)).join(", ")}],`;
  });
  return `${HEAD}
/** Rộng, cao, sâu khi cạnh dài nhất của mô hình (trước khi xoay nhẹ) bằng 1. */
export const PAPER_BOX: Record<string, readonly [number, number, number]> = {
${rows.join("\n")}
};
`;
}

function check(file: string, want: string) {
  const at = path.join(DIR, file);
  if (process.env.UPDATE_PAPER_ART) writeFileSync(at, want, "utf8");
  let have = "";
  try {
    have = readFileSync(at, "utf8");
  } catch {
    /* chưa có */
  }
  expect(have === want, `${file} đã cũ, chạy lại với UPDATE_PAPER_ART=1`).toBe(true);
}

describe("tranh giấy của bàn học", () => {
  it("paperArt.generated.ts khớp với tranh SVG", () => check("paperArt.generated.ts", renderArt()));
  it("paperBox.generated.ts khớp với tranh SVG", () => check("paperBox.generated.ts", renderBox()));
  it("mọi màu đều nằm trong bảng màu của bàn", () => {
    const names = new Set(keys.flatMap((k) => drawn[k]!.art.layers.flatMap((l) => (l[0] === "f" ? [l[2], l[3]] : [l[2]]))));
    expect([...names].filter((n) => !(n in PAPER_COLORS))).toEqual([]);
  });
  it("mỗi mô hình tối đa khoảng 4k tam giác", () => {
    const heavy = keys.map((k) => [k, triangles(drawn[k]!)] as const).filter(([, n]) => n > 4600);
    expect(heavy).toEqual([]);
  });
});
