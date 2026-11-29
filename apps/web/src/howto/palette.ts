/**
 * Bảng màu minh hoạ của /howto (flat design ấm: đất nung, hổ phách, xanh lá, kim loại).
 * Mỗi màu gốc có một tông tối để tạo khối. Màu model vẽ được kéo về màu gần nhất trong bảng
 * nên mọi bài cùng một "tông tranh", kể cả khi model chọn màu lạ.
 */
import { parseColor } from "./morph";
import type { SvgNode } from "./schema";

export const INK = "#2D2A32";

/** [tên, màu gốc, tông tối] — dùng trong prompt và để kéo màu. */
export const HOWTO_PALETTE: [string, string, string][] = [
  ["red", "#E4572E", "#B8401F"],
  ["terracotta", "#E07A5F", "#B85C44"],
  ["orange", "#F3A712", "#C9860A"],
  ["yellow", "#FFD166", "#E5B03F"],
  ["green", "#6BBF59", "#4E9A3F"],
  ["teal", "#2EC4B6", "#1E9A8F"],
  ["blue", "#3A86FF", "#2A63C4"],
  ["purple", "#8E7DBE", "#6B5B9A"],
  ["pink", "#FF8FAB", "#E06A88"],
  ["wood", "#C68B59", "#9C6A3F"],
  ["skin", "#F4C7A1", "#D9A57C"],
  ["paper", "#FFF6E5", "#F0DEC0"],
  ["metal", "#D9DEE7", "#A3ABBD"],
  ["dark", "#4A4752", "#2D2A32"],
];

const SWATCHES: [number, number, number][] = [
  ...HOWTO_PALETTE.flatMap(([, a, b]) => [a, b]),
  INK,
  "#FFFFFF",
].map((c) => parseColor(c)!);

const hex = (rgb: number[]) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();

/** Khoảng cách màu có trọng số theo cảm nhận (redmean). */
function dist(a: number[], b: number[]): number {
  const rm = (a[0] + b[0]) / 2;
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db;
}

/** Màu bất kỳ → màu gần nhất trong bảng. "none"/"transparent"/màu không đọc được giữ nguyên. */
export function snapColor(c: string): string {
  const rgb = parseColor(c);
  if (!rgb) return c;
  let best = SWATCHES[0];
  let bd = Infinity;
  for (const s of SWATCHES) {
    const d = dist(rgb, s);
    if (d < bd) {
      bd = d;
      best = s;
    }
  }
  return hex(best);
}

/** Kéo fill/stroke của cả cây về bảng màu (trả cây mới). */
export function snapTree(nodes: SvgNode[]): SvgNode[] {
  return nodes.map((n) => {
    if (n.tag === "#text") return n;
    const attrs = { ...n.attrs };
    if (attrs.fill) attrs.fill = snapColor(attrs.fill);
    if (attrs.stroke) attrs.stroke = snapColor(attrs.stroke);
    return n.children ? { ...n, attrs, children: snapTree(n.children) } : { ...n, attrs };
  });
}

/** Dòng mô tả bảng màu cho prompt. */
export function paletteForPrompt(): string {
  return HOWTO_PALETTE.map(([name, base, shade]) => `${name} ${base} (shade ${shade})`).join(", ") + `, outline ${INK}, white #FFFFFF`;
}
