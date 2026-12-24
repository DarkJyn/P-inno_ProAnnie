/**
 * Đổi hình SVG của bài (HowtoGuide) thành NÉT để cây sáp vẽ lại: mỗi nét là một đường gấp khúc mịn, đi đúng chiều tay vẽ.
 * Thuần, không three, không DOM.
 */
import { visibleAt, type HowtoGuide, type SvgNode } from "@/howto/schema";

export type Pt = readonly [number, number];

export interface InkStroke {
  /** Điểm trên khung 400 × 300 của bài. */
  pts: Pt[];
  length: number;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Bước lấy mẫu trên đường cong, đơn vị của khung bài. */
const STEP = 2.5;
const TAU = Math.PI * 2;

const num = (v: string | undefined, or = 0) => {
  const n = Number.parseFloat(v ?? "");
  return Number.isFinite(n) ? n : or;
};
const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function lengthOf(pts: readonly Pt[]): number {
  let sum = 0;
  for (let i = 1; i < pts.length; i++) sum += dist(pts[i - 1]!, pts[i]!);
  return sum;
}

function curve(out: Pt[], at: (u: number) => Pt, rough: number) {
  const n = Math.max(2, Math.ceil(rough / STEP));
  for (let i = 1; i <= n; i++) out.push(at(i / n));
}

/** Cung elip theo cú pháp SVG (điểm đầu → điểm cuối). */
function arc(out: Pt[], p: Pt, rx: number, ry: number, turn: number, large: boolean, sweep: boolean, q: Pt) {
  if (!rx || !ry || dist(p, q) < 1e-6) {
    out.push(q);
    return;
  }
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const dx = (p[0] - q[0]) / 2;
  const dy = (p[1] - q[1]) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const over = Math.sqrt((x1 / rx) ** 2 + (y1 / ry) ** 2);
  const a = Math.abs(rx) * Math.max(1, over);
  const b = Math.abs(ry) * Math.max(1, over);
  const top = Math.max(0, (a * b) ** 2 - (a * y1) ** 2 - (b * x1) ** 2);
  const k = (large === sweep ? -1 : 1) * Math.sqrt(top / ((a * y1) ** 2 + (b * x1) ** 2));
  const cx1 = (k * a * y1) / b;
  const cy1 = (-k * b * x1) / a;
  const cx = cos * cx1 - sin * cy1 + (p[0] + q[0]) / 2;
  const cy = sin * cx1 + cos * cy1 + (p[1] + q[1]) / 2;
  const from = Math.atan2((y1 - cy1) / b, (x1 - cx1) / a);
  let span = Math.atan2((-y1 - cy1) / b, (-x1 - cx1) / a) - from;
  if (sweep && span < 0) span += TAU;
  if (!sweep && span > 0) span -= TAU;
  curve(
    out,
    (u) => {
      const t = from + span * u;
      const x = a * Math.cos(t);
      const y = b * Math.sin(t);
      return [cx + cos * x - sin * y, cy + sin * x + cos * y];
    },
    Math.abs(span) * Math.max(a, b),
  );
}

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Thuộc tính `d` → các đường con. Lệnh lạ hoặc thiếu số thì dừng ở đó, giữ phần đã đọc. */
export function parsePath(d: string): Pt[][] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  const lines: Pt[][] = [];
  let line: Pt[] = [];
  let at: Pt = [0, 0];
  let handle: Pt | null = null;
  let handleOf = "";
  let i = 0;
  let cmd = "";
  const flush = () => {
    if (line.length > 1) lines.push(line);
    line = [];
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i]!)) cmd = tokens[i++]!;
    const op = cmd.toUpperCase();
    const need = ARGS[op];
    if (need === undefined) break;
    if (op === "Z") {
      if (line.length) {
        at = line[0]!;
        line.push(at);
      }
      flush();
      cmd = "";
      continue;
    }
    const a = tokens.slice(i, i + need).map(Number);
    if (a.length < need || a.some((n) => !Number.isFinite(n))) break;
    i += need;
    const rel = cmd !== op;
    const [ox, oy] = rel ? at : [0, 0];
    const p = (k: number): Pt => [a[k]! + ox, a[k + 1]! + oy];
    const start = at;
    if (op === "M") {
      flush();
      at = p(0);
      line = [at];
      cmd = rel ? "l" : "L";
      handle = null;
      continue;
    }
    if (!line.length) line = [at];
    const mirror = (of: string): Pt => (handle && of.includes(handleOf) ? [2 * start[0] - handle[0], 2 * start[1] - handle[1]] : start);
    let next: Pt | null = null;
    if (op === "L") line.push((at = p(0)));
    else if (op === "H") line.push((at = [a[0]! + ox, at[1]]));
    else if (op === "V") line.push((at = [at[0], a[0]! + oy]));
    else if (op === "A") arc(line, start, a[0]!, a[1]!, (a[2]! * Math.PI) / 180, a[3] !== 0, a[4] !== 0, (at = p(5)));
    else if (op === "Q" || op === "T") {
      const c = op === "Q" ? p(0) : mirror("QT");
      const e = (at = op === "Q" ? p(2) : p(0));
      curve(line, (u) => [0, 1].map((n) => (1 - u) ** 2 * start[n]! + 2 * u * (1 - u) * c[n]! + u * u * e[n]!) as unknown as Pt, dist(start, c) + dist(c, e));
      next = c;
    } else {
      const c1 = op === "C" ? p(0) : mirror("CS");
      const c2 = op === "C" ? p(2) : p(0);
      const e = (at = op === "C" ? p(4) : p(2));
      curve(
        line,
        (u) => [0, 1].map((n) => (1 - u) ** 3 * start[n]! + 3 * u * (1 - u) ** 2 * c1[n]! + 3 * u * u * (1 - u) * c2[n]! + u ** 3 * e[n]!) as unknown as Pt,
        dist(start, c1) + dist(c1, c2) + dist(c2, e),
      );
      next = c2;
    }
    handle = next;
    handleOf = op;
  }
  flush();
  return lines;
}

/** Chấm tròn đặc: bút chấm vào giữa rồi xoáy ra ngoài cho kín. */
function dab(cx: number, cy: number, r: number): Pt[] {
  const edge = Math.max(1, r * 0.62);
  const turns = 2.2;
  const n = 44;
  return Array.from({ length: n + 1 }, (_, i): Pt => {
    const a = (i / n) * turns * TAU - Math.PI / 2;
    const q = edge * Math.min(1, (i / n) * 1.8);
    return [cx + Math.cos(a) * q, cy + Math.sin(a) * q];
  });
}

function outline(n: SvgNode): Pt[][] {
  const a = n.attrs;
  const points = () => {
    const v = (a.points ?? "").match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
    return Array.from({ length: Math.floor(v.length / 2) }, (_, i): Pt => [v[i * 2]!, v[i * 2 + 1]!]);
  };
  switch (n.tag) {
    case "path":
      return parsePath(a.d ?? "");
    case "line":
      return [[[num(a.x1), num(a.y1)], [num(a.x2), num(a.y2)]]];
    case "polyline":
      return [points()];
    case "polygon": {
      const p = points();
      return p.length ? [[...p, p[0]!]] : [];
    }
    case "rect": {
      const [x, y, w, h] = [num(a.x), num(a.y), num(a.width), num(a.height)];
      return [[[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]];
    }
    case "circle":
    case "ellipse": {
      const [cx, cy] = [num(a.cx), num(a.cy)];
      const rx = num(a.rx ?? a.r);
      const ry = num(a.ry ?? a.r);
      if (a.fill && a.fill !== "none" && Math.max(rx, ry) <= 14) return [dab(cx, cy, Math.min(rx, ry))];
      const ring: Pt[] = [];
      const m = Math.max(12, Math.ceil((TAU * Math.max(rx, ry)) / STEP));
      for (let i = 0; i <= m; i++) ring.push([cx + rx * Math.sin((i / m) * TAU), cy - ry * Math.cos((i / m) * TAU)]);
      return [ring];
    }
    default:
      return (n.children ?? []).flatMap(outline);
  }
}

/** Chia đoạn dài cho nét run tay rất nhẹ (vẫn liền một nét), góc giữ nguyên chỗ. */
function handDrawn(pts: Pt[], seed: number): Pt[] {
  const out: Pt[] = [pts[0]!];
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const d = dist(a, b);
    if (d < 1e-6) continue;
    const n = Math.max(1, Math.round(d / STEP));
    // cạnh thẳng dài hơi phồng một chút như tay người, hai đầu không đổi
    const bow = d > 12 ? Math.min(1.1, d * 0.012) * Math.sin(seed * 2.3 + i * 1.7) : 0;
    for (let k = 1; k <= n; k++) {
      const u = k / n;
      const off = bow * Math.sin(Math.PI * u) + (d > 12 ? 0.35 * Math.sin(Math.PI * u) * Math.sin((s + d * u) * 0.11 + seed) : 0);
      out.push([a[0] + (b[0] - a[0]) * u - ((b[1] - a[1]) / d) * off, a[1] + (b[1] - a[1]) * u + ((b[0] - a[0]) / d) * off]);
    }
    s += d;
  }
  return out;
}

export function strokesOf(nodes: readonly SvgNode[], seed = 1): InkStroke[] {
  return nodes
    .flatMap(outline)
    .filter((p) => p.length > 1)
    .map((p, i) => {
      const pts = handDrawn(p, seed + i * 1.9);
      return { pts, length: lengthOf(pts) };
    })
    .filter((s) => s.length > 0);
}

/**
 * Chỗ đặt lại trên trang của sổ. Annie nói "hình vuông TO ở GIỮA tờ giấy" nên trên sổ bức tường rộng gần nửa trang và
 * nằm giữa; mái thấp lại, ông mặt trời nhỏ hơn và đứng sát mái để nhường chỗ.
 */
const isHouse = (g: Pick<HowtoGuide, "parts">) => ["wall", "roof", "sun"].every((id) => g.parts.some((p) => p.id === id));
/** Mỗi phần của ngôi nhà: [gốc x, gốc y] trong hình gốc → [x, y] trên sổ, phóng [ngang, dọc]. */
type Place = { from: Pt; to: Pt; by: Pt };
const WALL: Place = { from: [120, 130], to: [105, 100], by: [170 / 140, 162 / 132] };
const HOUSE_PLACE: Record<string, Place> = {
  wall: WALL,
  door: WALL,
  window: WALL,
  roof: { from: [190, 130], to: [190, 100], by: [108 / 90, 60 / 82] },
  sun: { from: [336, 66], to: [307, 51], by: [0.64, 0.64] },
};

function strokesOfPart(guide: HowtoGuide, i: number): InkStroke[] {
  const part = guide.parts[i]!;
  const strokes = strokesOf(part.nodes, i * 7 + 1);
  const place = isHouse(guide) ? HOUSE_PLACE[part.id] : undefined;
  if (!place) return strokes;
  const { from, to, by } = place;
  return strokes.map((s) => {
    const pts = s.pts.map(([x, y]): Pt => [to[0] + (x - from[0]) * by[0], to[1] + (y - from[1]) * by[1]]);
    return { pts, length: lengthOf(pts) };
  });
}

/** Nét đã có trước bước `from` và nét mới của các bước from..to, theo đúng thứ tự vẽ. */
export function strokesFor(guide: HowtoGuide, from: number, to: number): { old: InkStroke[]; fresh: InkStroke[] } {
  const last = Math.min(guide.steps.length - 1, Math.max(0, to));
  const first = Math.min(last, Math.max(0, from));
  const before = visibleAt(guide, first - 1);
  const now = visibleAt(guide, last);
  const seen = new Set<string>();
  const fresh: InkStroke[] = [];
  const take = (id: string) => {
    const i = guide.parts.findIndex((p) => p.id === id);
    if (i < 0 || seen.has(id) || !now.has(id)) return;
    seen.add(id);
    fresh.push(...strokesOfPart(guide, i));
  };
  for (let k = first; k <= last; k++) guide.steps[k]?.show.forEach((id) => !before.has(id) && take(id));
  const old = guide.parts.flatMap((p, i) => (before.has(p.id) && now.has(p.id) ? strokesOfPart(guide, i) : []));
  return { old, fresh };
}

/** Khung bao của cả bức tranh hoàn chỉnh: mọi bước dùng chung một tỉ lệ nên nét cũ không xê dịch. Nhà thì nới đều hai bên bức tường. */
export function boundsOfGuide(guide: HowtoGuide): Box {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < guide.parts.length; i++) {
    for (const s of strokesOfPart(guide, i)) {
      for (const [x, y] of s.pts) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
    }
  }
  if (isHouse(guide)) {
    const xs = strokesOfPart(guide, guide.parts.findIndex((p) => p.id === "wall")).flatMap((s) => s.pts.map((p) => p[0]));
    const middle = (Math.min(...xs) + Math.max(...xs)) / 2;
    const half = Math.max(middle - x0, x1 - middle);
    [x0, x1] = [middle - half, middle + half];
  }
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 400, h: 300 };
}

export function pointAt(s: InkStroke, length: number): Pt {
  let left = Math.max(0, length);
  for (let i = 1; i < s.pts.length; i++) {
    const a = s.pts[i - 1]!;
    const b = s.pts[i]!;
    const d = dist(a, b);
    if (left <= d) {
      const u = d ? left / d : 0;
      return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    }
    left -= d;
  }
  return s.pts[s.pts.length - 1]!;
}
