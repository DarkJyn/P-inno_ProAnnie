/**
 * Hình học trên màn hình (CSS px) của bàn học: khổ máy, mép bàn có chữ, vùng chạm. Thuần, không import three:
 * màn hình React dùng `lipHeight` để đặt câu nói đúng lên mép gỗ.
 */
import type { DeskLayout } from "./set";
import type { DeskHotspot } from "./types";

/** Cạnh nhỏ nhất của một vùng chạm. */
export const MIN_TOUCH = 64;
/** Khoảng trống tối thiểu giữa vật điều khiển và nội dung. */
export const GAP = 12;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Pt = readonly [number, number];

export function layoutOf(w: number, h: number): DeskLayout {
  if (w > h) return "wide";
  return w / h > 0.55 ? "tall" : "slim";
}

/** Chiều cao mép bàn phía bé, nơi khắc câu Annie đang nói (đủ 2 dòng). */
export function lipHeight(w: number, h: number): number {
  const layout = layoutOf(w, h);
  if (layout === "wide") return Math.round(Math.min(118, Math.max(64, h * 0.115)));
  return Math.round(Math.min(136, Math.max(96, h * (layout === "tall" ? 0.1 : 0.122))));
}

/** Rãnh khắc câu nói cách mỗi mép màn hình chừng này; chữ phải lùi thêm ít nhất LIP_PAD nữa. */
export function lipInset(w: number): number {
  return Math.round(w < 520 ? 14 : Math.min(w * 0.1, 150));
}
export const LIP_PAD = 12;

/** Bao lồi của các điểm, theo chiều kim đồng hồ trên màn hình. */
export function hull(points: readonly Pt[]): Pt[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Pt[]) => {
    const out: Pt[] = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2]!, out[out.length - 1]!, q) <= 0) out.pop();
      out.push(q);
    }
    out.pop();
    return out;
  };
  return [...half(p), ...half(p.reverse())];
}

export function boundsOf(points: readonly Pt[]): Rect {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Độ lún của ô chữ nhật vào đa giác lồi (0 = không chạm). Dùng trục tách. */
export function overlapDepth(r: Rect, poly: readonly Pt[]): number {
  if (poly.length < 3) return 0;
  const box: Pt[] = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];
  const axes: Pt[] = [[1, 0], [0, 1]];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len > 1e-6) axes.push([(b[1] - a[1]) / len, (a[0] - b[0]) / len]);
  }
  let depth = Infinity;
  for (const [ax, ay] of axes) {
    const span = (list: readonly Pt[]) => {
      let lo = Infinity;
      let hi = -Infinity;
      for (const [x, y] of list) {
        const d = x * ax + y * ay;
        lo = Math.min(lo, d);
        hi = Math.max(hi, d);
      }
      return [lo, hi] as const;
    };
    const [a0, a1] = span(box);
    const [b0, b1] = span(poly);
    depth = Math.min(depth, a1 - b0, b1 - a0);
    if (depth <= 0) return 0;
  }
  return depth;
}

export const grow = (r: Rect, by: number): Rect => ({ x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 });

function clampInto(r: Rect, area: Rect): void {
  r.w = Math.min(r.w, area.w);
  r.h = Math.min(r.h, area.h);
  r.x = Math.min(area.x + area.w - r.w, Math.max(area.x, r.x));
  r.y = Math.min(area.y + area.h - r.h, Math.max(area.y, r.y));
}

/**
 * Chỉnh vùng chạm: cạnh ≥ 64 px, nằm trọn trong `area`, không đè nhau. Hai vùng đè nhau thì cắt đôi phần đè
 * theo chiều đè ít hơn; hết chỗ cắt thì đẩy nhau ra.
 */
export function tidyHotspots(spots: DeskHotspot[], area: Rect): DeskHotspot[] {
  const out = spots
    .filter((s) => s.x < area.x + area.w && s.x + s.w > area.x && s.y < area.y + area.h && s.y + s.h > area.y)
    .map((s) => {
      const x0 = Math.max(area.x, s.x);
      const y0 = Math.max(area.y, s.y);
      const x1 = Math.min(area.x + area.w, s.x + s.w);
      const y1 = Math.min(area.y + area.h, s.y + s.h);
      const w = Math.max(MIN_TOUCH, x1 - x0);
      const h = Math.max(MIN_TOUCH, y1 - y0);
      const r = { ...s, x: (x0 + x1 - w) / 2, y: (y0 + y1 - h) / 2, w, h };
      clampInto(r, area);
      return r;
    });
  for (let pass = 0; pass < 12; pass++) {
    let clean = true;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i]!;
        const b = out[j]!;
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ox <= 0.01 || oy <= 0.01) continue;
        clean = false;
        if (ox < oy) separate(a, b, "x", "w", ox);
        else separate(a, b, "y", "h", oy);
        clampInto(a, area);
        clampInto(b, area);
      }
    }
    if (clean) break;
  }
  return out;
}

function separate(a: Rect, b: Rect, pos: "x" | "y", size: "w" | "h", over: number): void {
  const [lo, hi] = a[pos] + a[size] / 2 <= b[pos] + b[size] / 2 ? [a, b] : [b, a];
  const cutLo = Math.min(over / 2, lo[size] - MIN_TOUCH);
  const cutHi = Math.min(over - cutLo, hi[size] - MIN_TOUCH);
  lo[size] -= cutLo;
  hi[size] -= cutHi;
  hi[pos] += cutHi;
  const rest = over - cutLo - cutHi;
  if (rest > 0) {
    lo[pos] -= rest / 2;
    hi[pos] += rest / 2;
  }
}
