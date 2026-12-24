/** Đổi tranh SVG của EduKit thành dữ liệu lớp giấy (xem src/world/desk/props/paperFormat.ts). Chỉ chạy trong test sinh file. */
import type * as THREE from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { encode, type PaperArt, type PaperLayer, type Pt } from "@/world/desk/props/paperFormat";

type Ring = [number, number][];
interface Fill {
  kind: "f";
  color: string;
  shade: string;
  outer: Ring;
  holes: Ring[];
}
interface Line {
  kind: "s";
  color: string;
  width: number;
  pts: Ring;
}
interface Dot {
  kind: "o";
  color: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}
type Piece = Fill | Line | Dot;

const loader = new SVGLoader();

/** `var(--ek-ill-leaf, #69DB7C)` → "leaf"; màu viết thẳng giữ nguyên. */
function colorName(raw: string | null): string {
  const m = /--ek-ill-([a-z-]+)/.exec(raw ?? "");
  if (m) return m[1]!;
  const c = (raw ?? "").trim().toLowerCase();
  return c === "#fff" || c === "#ffffff" || c === "white" ? "highlight" : c;
}

/** Thuộc tính kế thừa từ các thẻ g bao ngoài. */
function attr(el: Element, name: string): string | null {
  for (let e: Element | null = el; e && e.tagName.toLowerCase() !== "span"; e = e.parentElement) {
    const v = e.getAttribute(name);
    if (v !== null) return v;
  }
  return null;
}

function transforms(el: Element): string[] {
  const list: string[] = [];
  for (let e: Element | null = el; e; e = e.parentElement) {
    const t = e.getAttribute("transform");
    if (t) list.unshift(t);
  }
  return list;
}

function load(body: string, chain: readonly string[]): THREE.ShapePath[] {
  const open = chain.map((t) => `<g transform="${t}">`).join("");
  return loader.parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${open}${body}${"</g>".repeat(chain.length)}</svg>`).paths;
}

const same = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-3;

/** Bỏ điểm thừa (Ramer–Douglas–Peucker). */
function thin(pts: Ring, tol: number, closed: boolean): Ring {
  if (closed) {
    const p = pts.length > 1 && same(pts[0]!, pts[pts.length - 1]!) ? pts.slice(0, -1) : pts;
    if (p.length < 4) return p;
    let far = 0;
    let best = -1;
    p.forEach((q, i) => {
      const d = Math.hypot(q[0] - p[0]![0], q[1] - p[0]![1]);
      if (d > best) [best, far] = [d, i];
    });
    return [...thin(p.slice(0, far + 1), tol, false).slice(0, -1), ...thin([...p.slice(far), p[0]!], tol, false).slice(0, -1)];
  }
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0]!, pts[pts.length - 1]!];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let best = 0;
  let at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i]!;
    const d = L < 1e-6 ? Math.hypot(x - a[0], y - a[1]) : Math.abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])) / L;
    if (d > best) [best, at] = [d, i];
  }
  if (best <= tol) return [a, b];
  return [...thin(pts.slice(0, at + 1), tol, false).slice(0, -1), ...thin(pts.slice(at), tol, false)];
}

const ring = (p: THREE.Vector2[]): Ring => p.map((v) => [v.x, v.y]);

function leafPieces(el: Element, fill: string, shade: string | null, stroke: string, width: number): Piece[] {
  const chain = transforms(el);
  const tag = el.tagName.toLowerCase();
  const raw = [...el.attributes].filter((a) => ["d", "cx", "cy", "r", "rx", "ry", "x", "y", "width", "height", "points", "x1", "x2", "y1", "y2"].includes(a.name)).map((a) => `${a.name}="${a.value}"`);
  const paths = load(`<${tag} ${raw.join(" ")} fill="#000"/>`, chain);
  const unit = load(`<path d="M0 0L1 0"/>`, chain)[0]!.subPaths[0]!.getPoints();
  const scale = Math.hypot(unit[1]!.x - unit[0]!.x, unit[1]!.y - unit[0]!.y);
  const out: Piece[] = [];
  const round = tag === "circle" || (tag === "ellipse" && !el.getAttribute("transform"));
  for (const path of paths) {
    if (fill !== "none") {
      for (const s of SVGLoader.createShapes(path)) {
        const outer = ring(s.getPoints(14));
        const xs = outer.map((p) => p[0]);
        const ys = outer.map((p) => p[1]);
        const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
        const small = Math.max(x1 - x0, y1 - y0) < 9;
        if (small && (round || tag === "ellipse")) out.push({ kind: "o", color: fill, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, rx: (x1 - x0) / 2, ry: (y1 - y0) / 2 });
        else out.push({ kind: "f", color: fill, shade: shade ?? fill, outer: thin(outer, 0.075 * loose, true), holes: s.holes.map((h) => thin(ring(h.getPoints(14)), 0.06 * loose, true)) });
      }
    }
    if (stroke !== "none") {
      for (const sub of path.subPaths) {
        const pts = thin(ring(sub.getPoints(14)), 0.08 * loose, false);
        if (pts.length > 1) out.push({ kind: "s", color: stroke, width: width * scale, pts });
      }
    }
  }
  return out;
}

/** Bỏ viền mực và vệt sáng vẽ tay: bìa thật đã có mép dày và ánh đèn. */
function collect(el: Element, out: Piece[]): void {
  const kids = [...el.children].filter((k) => k.tagName.toLowerCase() !== "defs");
  const tag = el.tagName.toLowerCase();
  if (tag === "clippath") return;
  if (tag === "g" && kids[0]?.tagName.toLowerCase() === "clippath") {
    const base = kids[1]!;
    const top = kids[2]!.children[0]!;
    out.push(...leafPieces(base, colorName(attr(top, "fill")), colorName(attr(base, "fill")), "none", 0));
    return;
  }
  if (tag === "g" && kids.length === 2 && kids.every((k) => k.tagName.toLowerCase() === "path") && kids[0]!.getAttribute("d") === kids[1]!.getAttribute("d") && attr(kids[0]!, "fill") === "none") {
    out.push(...leafPieces(kids[1]!, "none", null, colorName(attr(kids[1]!, "stroke")), +(attr(kids[1]!, "stroke-width") ?? 1)));
    return;
  }
  if (tag === "g" || tag === "svg" || tag === "span") {
    kids.forEach((k) => collect(k, out));
    return;
  }
  const stroke = colorName(attr(el, "stroke") ?? "none");
  const fill = colorName(attr(el, "fill") ?? (stroke === "none" ? "line" : "none"));
  const opacity = +(attr(el, "opacity") ?? 1);
  if (fill === "highlight" && (opacity < 1 || el.getAttribute("transform")?.startsWith("rotate"))) return;
  if (fill === "none" && stroke === "highlight" && opacity < 0.95) return;
  const outline = fill !== "none" && (stroke === "line" || stroke.endsWith("-shade"));
  out.push(...leafPieces(el, fill, null, outline ? "none" : stroke, +(attr(el, "stroke-width") ?? 1)));
}

/* ----------------------------- trường khoảng cách 2D ----------------------------- */

const N = 169;
const CELL = 0.5;
const ORG = -10;

function segDist(px: number, py: number, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l = dx * dx + dy * dy;
  const t = l ? Math.min(1, Math.max(0, ((px - a[0]) * dx + (py - a[1]) * dy) / l)) : 0;
  return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t);
}
function inside(px: number, py: number, r: Ring): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [a, b] = [r[i]!, r[j]!];
    if (a[1] > py !== b[1] > py && px < ((b[0] - a[0]) * (py - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
function polyDist(px: number, py: number, rings: Ring[]): number {
  let d = Infinity;
  let c = false;
  for (const r of rings) {
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) d = Math.min(d, segDist(px, py, r[i]!, r[j]!));
    if (inside(px, py, r)) c = !c;
  }
  return c ? -d : d;
}
function pieceDist(p: Piece, x: number, y: number): number {
  if (p.kind === "f") return polyDist(x, y, [p.outer, ...p.holes]);
  if (p.kind === "o") {
    const k0 = Math.hypot((x - p.cx) / p.rx, (y - p.cy) / p.ry);
    const k1 = Math.hypot((x - p.cx) / p.rx ** 2, (y - p.cy) / p.ry ** 2);
    return k1 < 1e-6 ? -Math.min(p.rx, p.ry) : (k0 * (k0 - 1)) / k1;
  }
  let d = Infinity;
  for (let i = 1; i < p.pts.length; i++) d = Math.min(d, segDist(x, y, p.pts[i - 1]!, p.pts[i]!));
  return d - p.width / 2;
}

const grid = (fn: (x: number, y: number) => number): Float64Array => {
  const g = new Float64Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) g[j * N + i] = fn(ORG + i * CELL, ORG + j * CELL);
  return g;
};

/** Marching squares: các vòng kín của mức `iso`. */
function contours(g: Float64Array, iso: number): Ring[] {
  const next = new Map<number, { to: number; p: [number, number] }>();
  const cross = (a: number, b: number): [number, number] => {
    const t = (iso - g[a]!) / (g[b]! - g[a]!);
    const at = (k: number) => [ORG + (k % N) * CELL, ORG + Math.floor(k / N) * CELL] as const;
    const [p, q] = [at(a), at(b)];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  };
  const id = (a: number, b: number) => Math.min(a, b) * 2 + (Math.abs(a - b) === 1 ? 0 : 1);
  for (let j = 0; j < N - 1; j++)
    for (let i = 0; i < N - 1; i++) {
      const c = [j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i];
      const s = c.map((k) => g[k]! < iso);
      // Đi quanh ô: từ chỗ ra khỏi vùng trong tới chỗ vào lại, giữ vùng trong ở một bên.
      const outs: number[] = [];
      const ins: number[] = [];
      for (let e = 0; e < 4; e++) {
        if (s[e] && !s[(e + 1) % 4]) outs.push(e);
        if (!s[e] && s[(e + 1) % 4]) ins.push(e);
      }
      outs.forEach((o) => {
        const e = ins.reduce((best, k) => ((o - k + 4) % 4 < (o - best + 4) % 4 ? k : best), ins[0]!);
        const A = id(c[e]!, c[(e + 1) % 4]!);
        next.set(A, { to: id(c[o]!, c[(o + 1) % 4]!), p: cross(c[e]!, c[(e + 1) % 4]!) });
      });
    }
  const rings: Ring[] = [];
  while (next.size) {
    const start = next.keys().next().value as number;
    const r: Ring = [];
    for (let k = start, n = next.get(k); n; k = n.to, n = next.get(k)) {
      r.push(n.p);
      next.delete(k);
    }
    if (r.length > 5) rings.push(r);
  }
  return rings;
}

const area = (r: Ring) => r.reduce((s, p, i) => s + p[0] * r[(i + 1) % r.length]![1] - r[(i + 1) % r.length]![0] * p[1], 0) / 2;
const num = (v: number) => +v.toFixed(2);

export interface Drawn {
  art: PaperArt;
  /** Khung bao cả bìa lưng [x0, y0, x1, y1] và số tầng. */
  box: [number, number, number, number];
  levels: number;
}

const BORDER = 1.15;
const CLOSE = 2;

/** Sai số cho phép khi bỏ điểm thừa (1 = 0,075 / 64 khổ tranh). Tranh nhiều mảnh nới ra để gọn lưới. */
let loose = 1;

export function drawPaper(markup: string, coarse = 1): Drawn {
  loose = coarse;
  const doc = new DOMParser().parseFromString(markup, "text/html");
  const pieces: Piece[] = [];
  collect(doc.querySelector("svg")!, pieces);
  const seen = pieces.filter((p) => p.color !== "none" && p.color !== "transparent");

  // Tầng: cao hơn mọi mảnh vẽ trước mà nó đè lên.
  const masks = seen.map((p) => {
    const m = new Uint8Array(76 * 76);
    for (let j = 0; j < 76; j++) for (let i = 0; i < 76; i++) m[j * 76 + i] = pieceDist(p, i - 6, j - 6) < (p.kind === "f" ? -0.25 : 0.3) ? 1 : 0;
    return m;
  });
  const levels: number[] = [];
  seen.forEach((_, i) => {
    let top = 0;
    for (let j = 0; j < i; j++) if (levels[j]! > top && masks[i]!.some((v, k) => v && masks[j]![k])) top = levels[j]!;
    levels.push(top + 1);
  });

  // Bìa lưng = hợp mọi mảnh, nới viền rồi bo khe lõm.
  const union = grid((x, y) => seen.reduce((d, p) => Math.min(d, pieceDist(p, x, y)), Infinity));
  const wide = contours(union, BORDER + CLOSE).map((r) => thin(r, 0.02, true));
  const field = grid((x, y) => polyDist(x, y, wide));
  const loops = contours(field, -CLOSE).map((r) => thin(r, 0.055 * loose, true)).filter((r) => r.length > 2);
  const sign = Math.sign(area([...loops].sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0]!));
  const outers = loops.filter((r) => Math.sign(area(r)) === sign && Math.abs(area(r)) > 1.5).sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  const holes = loops.filter((r) => Math.sign(area(r)) !== sign && Math.abs(area(r)) > 7);

  // Mảnh rời nối vào cụm đã có bằng dây đồng ngắn nhất, xếp từ lớn tới bé.
  const wires: [number, number, number, number][] = [];
  const joined: Ring[] = [outers[0]!];
  const rest = outers.slice(1);
  while (rest.length) {
    let best = { d: Infinity, k: 0, a: [0, 0] as Pt, b: [0, 0] as Pt };
    rest.forEach((r, k) => {
      for (const a of r) for (const o of joined) for (const b of o) {
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d < best.d) best = { d, k, a, b };
      }
    });
    const { a, b, d, k } = best;
    const [ux, uy] = [(b[0] - a[0]) / (d || 1), (b[1] - a[1]) / (d || 1)];
    wires.push([num(a[0] - ux * 2), num(a[1] - uy * 2), num(b[0] + ux * 2.5), num(b[1] + uy * 2.5)]);
    joined.push(...rest.splice(k, 1));
  }

  const layers: PaperLayer[] = seen.map((p, i): PaperLayer => {
    const z = levels[i]!;
    if (p.kind === "f") return ["f", z, p.color, p.shade, encode(p.outer), ...p.holes.map(encode)];
    if (p.kind === "s") return ["s", z, p.color, num(p.width), encode(p.pts)];
    return ["o", z, p.color, num(p.cx), num(p.cy), num(p.rx), num(p.ry)];
  });
  const all = outers.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  return {
    art: { back: outers.map((o) => ({ outer: encode(o), holes: holes.filter((h) => inside(h[0]![0], h[0]![1], o)).map(encode) })), wires, layers },
    box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    levels: Math.max(...levels),
  };
}
