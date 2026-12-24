/** Khuôn dữ liệu của paperArt.generated.ts, dùng chung cho test sinh file và lúc dựng hình. Không import three. */

/** Hệ toạ độ tranh: 64 × 64, y hướng xuống, như SVG gốc. */
export type Pt = readonly [number, number];

/**
 * Một lớp giấy:
 *   ["f", tầng, màu, màu tối, đường bao, ...lỗ]   tấm cắt theo hình
 *   ["s", tầng, màu, bề dày, đường]               sợi giấy cuộn
 *   ["o", tầng, màu, cx, cy, rx, ry]              hạt tròn dẹt (mắt, má, nút)
 */
export type PaperLayer = readonly ["f", number, string, string, ...string[]] | readonly ["s", number, string, number, string] | readonly ["o", number, string, number, number, number, number];

export interface PaperArt {
  /** Tấm bìa lưng: các đường bao kín (ngoài và lỗ). */
  back: readonly { outer: string; holes: readonly string[] }[];
  /** Dây đồng nối các mảnh rời với thân: x1, y1, x2, y2. */
  wires: readonly (readonly [number, number, number, number])[];
  layers: readonly PaperLayer[];
}

const CODE = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const STEP = 40;
const SHIFT = 16;

export function encode(points: readonly Pt[]): string {
  let s = "";
  for (const p of points)
    for (const v of p) {
      const q = Math.min(4095, Math.max(0, Math.round((v + SHIFT) * STEP)));
      s += CODE[q >> 6]! + CODE[q & 63]!;
    }
  return s;
}

export function decode(s: string): [number, number][] {
  const out: [number, number][] = [];
  const at = (i: number) => ((CODE.indexOf(s[i]!) << 6) | CODE.indexOf(s[i + 1]!)) / STEP - SHIFT;
  for (let i = 0; i + 3 < s.length; i += 4) out.push([at(i), at(i + 2)]);
  return out;
}
