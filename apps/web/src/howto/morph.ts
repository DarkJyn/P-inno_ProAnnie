/**
 * Toán biến hình (morph) cho /howto, thuần (không DOM) để test được.
 * Mỗi hình = một "vòng điểm" (ring) đã lấy mẫu đều trên đường viền + màu. Biến hình A → B:
 * lấy mẫu cùng số điểm, xoay điểm bắt đầu (và chiều) của B cho gần A nhất, rồi nội suy tuyến tính.
 */

export type Pt = [number, number];

export interface Shape {
  ring: Pt[];
  closed: boolean;
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
}

export const RING_POINTS = 72;

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutBack = (t: number) => {
  const c = 1.4;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

/** Lấy mẫu lại `n` điểm cách đều theo chiều dài đường gấp khúc. */
export function resample(ring: Pt[], n: number, closed: boolean): Pt[] {
  if (ring.length === 0) return Array.from({ length: n }, () => [0, 0] as Pt);
  if (ring.length === 1) return Array.from({ length: n }, () => [...ring[0]] as Pt);
  const pts = closed ? [...ring, ring[0]] : ring;
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(d);
    total += d;
  }
  if (total === 0) return Array.from({ length: n }, () => [...ring[0]] as Pt);
  const out: Pt[] = [];
  const steps = closed ? n : n - 1;
  let j = 0;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    const target = (total * i) / steps;
    while (j < seg.length - 1 && acc + seg[j] < target) acc += seg[j++];
    const f = seg[j] === 0 ? 0 : Math.min(1, (target - acc) / seg[j]);
    const a = pts[j];
    const b = pts[j + 1];
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

function cost(a: Pt[], b: Pt[], off: number, rev: boolean): number {
  const n = a.length;
  let s = 0;
  for (let i = 0; i < n; i++) {
    const k = rev ? (off - i + n * 2) % n : (i + off) % n;
    s += (a[i][0] - b[k][0]) ** 2 + (a[i][1] - b[k][1]) ** 2;
  }
  return s;
}

/** Xoay (và đảo chiều nếu cần) vòng kín `b` để khớp `a` nhất. Hai vòng phải cùng số điểm. */
export function align(a: Pt[], b: Pt[]): Pt[] {
  const n = b.length;
  let best = { off: 0, rev: false, c: Infinity };
  const stride = Math.max(1, Math.floor(n / 36));
  for (const rev of [false, true]) {
    for (let off = 0; off < n; off += stride) {
      const c = cost(a, b, off, rev);
      if (c < best.c) best = { off, rev, c };
    }
  }
  return Array.from({ length: n }, (_, i) => b[best.rev ? (best.off - i + n * 2) % n : (i + best.off) % n]);
}

export function centroid(ring: Pt[]): Pt {
  if (!ring.length) return [0, 0];
  let x = 0;
  let y = 0;
  for (const p of ring) {
    x += p[0];
    y += p[1];
  }
  return [x / ring.length, y / ring.length];
}

/** Màu → [r,g,b]; null nếu không phải màu đặc (none, tên lạ). */
export function parseColor(c: string | undefined): [number, number, number] | null {
  if (!c) return null;
  const s = c.trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) return [0, 1, 2].map((i) => parseInt(m![1][i] + m![1][i], 16)) as [number, number, number];
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as [number, number, number];
  m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(s);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  const NAMED: Record<string, [number, number, number]> = {
    white: [255, 255, 255], black: [0, 0, 0], red: [255, 0, 0], green: [0, 128, 0], blue: [0, 0, 255],
    yellow: [255, 255, 0], orange: [255, 165, 0], gray: [128, 128, 128], grey: [128, 128, 128], brown: [165, 42, 42],
    pink: [255, 192, 203], purple: [128, 0, 128],
  };
  return NAMED[s] ?? null;
}

const hex = (rgb: number[]) => "#" + rgb.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");

export function lerpColor(a: string, b: string, t: number): string {
  const ca = parseColor(a);
  const cb = parseColor(b);
  if (!ca || !cb) return t < 0.5 ? a : b;
  return hex(ca.map((v, i) => v + (cb[i] - v) * t));
}

/** Hình "co về một điểm" (để hình thừa mọc ra / biến mất khi hai trạng thái lệch số hình). */
export function collapsed(like: Shape, at: Pt): Shape {
  return { ...like, ring: like.ring.map(() => [...at] as Pt), opacity: 0 };
}

export function lerpShape(a: Shape, b: Shape, t: number): Shape {
  const closed = a.closed || b.closed;
  const ra = a.ring.length === RING_POINTS ? a.ring : resample(a.ring, RING_POINTS, a.closed);
  let rb = b.ring.length === RING_POINTS ? b.ring : resample(b.ring, RING_POINTS, b.closed);
  if (a.closed && b.closed) rb = align(ra, rb);
  return {
    ring: ra.map((p, i) => [p[0] + (rb[i][0] - p[0]) * t, p[1] + (rb[i][1] - p[1]) * t] as Pt),
    closed,
    // "none" → màu: hiện dần bằng opacity thay vì nhảy màu
    fill: a.fill === "none" ? b.fill : b.fill === "none" ? a.fill : lerpColor(a.fill, b.fill, t),
    stroke: a.stroke === "none" ? b.stroke : b.stroke === "none" ? a.stroke : lerpColor(a.stroke, b.stroke, t),
    strokeWidth: a.strokeWidth + (b.strokeWidth - a.strokeWidth) * t,
    opacity: a.opacity + (b.opacity - a.opacity) * t,
  };
}

/** Ghép cặp hình theo thứ tự (model được dặn giữ cùng thứ tự giữa các trạng thái); thiếu thì co về tâm. */
export function morphShapes(from: Shape[], to: Shape[], t: number): Shape[] {
  const n = Math.max(from.length, to.length);
  const out: Shape[] = [];
  const cFrom = from[0] ? centroid(from[0].ring) : to[0] ? centroid(to[0].ring) : ([0, 0] as Pt);
  const cTo = to[0] ? centroid(to[0].ring) : cFrom;
  for (let i = 0; i < n; i++) {
    const a = from[i] ?? collapsed(to[i], cFrom);
    const b = to[i] ?? collapsed(from[i], cTo);
    out.push(lerpShape(a, b, t));
  }
  return out;
}

export function ringToPath(ring: Pt[], closed: boolean): string {
  if (!ring.length) return "";
  const r = (v: number) => Math.round(v * 10) / 10;
  return "M" + ring.map((p) => `${r(p[0])} ${r(p[1])}`).join("L") + (closed ? "Z" : "");
}
