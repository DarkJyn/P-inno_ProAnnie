/**
 * Mô hình giấy bìa: bìa lưng màu kem dày, từng mảnh tranh là một tấm bìa cắt rời có vát cạnh dán chồng lên,
 * mắt là hạt bóng, nét vẽ là sợi giấy cuộn, mảnh rời treo bằng dây đồng, cả hình cắm trên đế gỗ.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { FINISH, type FinishName } from "./material";
import { PAPER_COLORS } from "./paperColors";
import { decode, type PaperArt, type Pt } from "./paperFormat";
import { box } from "./shapes";

/** Độ dày tính theo đơn vị tranh (cả tranh rộng 64). */
export const PAPER = { back: 4.4, layer: 1.9, step: 1.35, bevel: 0.62, footH: 4.6, footD: 19, sink: 2.2 } as const;

export const layerTop = (level: number): number => PAPER.back / 2 + PAPER.layer + (level - 1) * PAPER.step;

const color = (name: string) => new THREE.Color(PAPER_COLORS[name] ?? name);
/** Giấy gốc: y hướng xuống → y hướng lên, tâm x = 0. */
const flip = (p: Pt): [number, number] => [p[0] - 32, 64 - p[1]];

function area(r: readonly Pt[]): number {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const [a, b] = [r[i]!, r[(i + 1) % r.length]!];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
}

type Tint = (x: number, y: number, z: number, nz: number) => THREE.Color;

class Sheet {
  readonly pos: number[] = [];
  readonly nor: number[] = [];
  readonly col: number[] = [];
  readonly idx: number[] = [];

  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, tint: Tint): number {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    tint(x, y, z, nz).toArray(this.col, this.col.length);
    return this.pos.length / 3 - 1;
  }

  geometry(finish: FinishName): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return withFinish(g, finish);
  }
}

function withFinish(g: THREE.BufferGeometry, finish: FinishName): THREE.BufferGeometry {
  const n = g.attributes.position!.count;
  const f = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) f.set(FINISH[finish], i * 3);
  g.setAttribute("aFinish", new THREE.BufferAttribute(f, 3));
  g.deleteAttribute("uv");
  return g;
}

function painted(g: THREE.BufferGeometry, c: THREE.Color, finish: FinishName): THREE.BufferGeometry {
  const n = g.attributes.position!.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
  return withFinish(g, finish);
}

interface Corner {
  x: number;
  y: number;
  /** Hướng dời vào trong khi vát (đã bù góc). */
  mx: number;
  my: number;
  /** Pháp tuyến cạnh trước và cạnh sau: trùng nhau ở chỗ cong mềm, khác nhau ở góc nhọn. */
  a: Pt;
  b: Pt;
}

/** Đường bao đi ngược chiều kim đồng hồ (lỗ thì xuôi) nên pháp tuyến ngoài luôn ở bên phải. */
function corners(r: readonly Pt[]): Corner[] {
  const n = r.length;
  const normal = (p: Pt, q: Pt): Pt => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
  };
  return r.map((p, i) => {
    const a = normal(r[(i + n - 1) % n]!, p);
    const b = normal(p, r[(i + 1) % n]!);
    let mx = a[0] + b[0];
    let my = a[1] + b[1];
    const l = Math.hypot(mx, my) || 1;
    mx /= l;
    my /= l;
    const k = 1 / Math.max(0.5, mx * a[0] + my * a[1]);
    const soft = a[0] * b[0] + a[1] * b[1] > 0.75;
    return { x: p[0], y: p[1], mx: mx * k, my: my * k, a: soft ? [mx, my] : a, b: soft ? [mx, my] : b };
  });
}

/** Tấm bìa cắt theo hình từ z0 tới z1, mép trên vát tròn; `both` thì có cả mặt lưng. */
function cut(s: Sheet, rings: readonly (readonly Pt[])[], z0: number, z1: number, bevel: number, tint: Tint, o: { both?: boolean; lean?: boolean } = {}): void {
  const solid = rings.map((r, i) => (area(r) > 0 === (i === 0) ? r : [...r].reverse()));
  const thick = (2 * Math.abs(area(solid[0]!))) / solid[0]!.reduce((l, p, i, r) => l + Math.hypot(p[0] - r[(i + 1) % r.length]![0], p[1] - r[(i + 1) % r.length]![1]), 0);
  const b = Math.min(bevel, thick * 0.45, (z1 - z0) * 0.45);
  const q = Math.SQRT1_2;
  // [lùi vào, z, phần pháp tuyến ngang, phần pháp tuyến đứng]
  const rows: [number, number, number, number][] = [
    [0, z1 - b, 1, 0],
    [b * (1 - q), z1 - b * (1 - q), q, q],
    [b, z1, 0.12, 0.99],
  ];
  if (o.lean || thick < 2.6) rows.splice(1, 1);
  if (o.both) rows.unshift([b, z0, 0.35, -0.93], [0, z0 + b, 1, 0]);
  else rows.unshift([0, z0, 1, 0]);

  const inner: THREE.Vector2[][] = [];
  for (const r of solid) {
    const cs = corners(r);
    const n = cs.length;
    const start = s.pos.length / 3;
    for (const [inset, z, h, v] of rows)
      for (const c of cs) for (const m of [c.a, c.b]) s.vertex(c.x - c.mx * inset, c.y - c.my * inset, z, m[0] * h, m[1] * h, v, tint);
    for (let k = 0; k + 1 < rows.length; k++)
      for (let i = 0; i < n; i++) {
        const p = start + k * n * 2 + i * 2 + 1;
        const p2 = start + k * n * 2 + ((i + 1) % n) * 2;
        s.idx.push(p, p2, p + n * 2, p2, p2 + n * 2, p + n * 2);
      }
    inner.push(cs.map((c) => new THREE.Vector2(c.x - c.mx * b, c.y - c.my * b)));
  }
  const faces = THREE.ShapeUtils.triangulateShape(inner[0]!, inner.slice(1));
  const flat = inner.flat();
  for (const [z, up] of o.both ? ([[z1, 1], [z0, -1]] as const) : ([[z1, 1]] as const)) {
    const at = s.pos.length / 3;
    for (const p of flat) s.vertex(p.x, p.y, z, 0, 0, up, tint);
    for (const [i, j, k] of faces as [number, number, number][]) {
      const ccw = (flat[j]!.x - flat[i]!.x) * (flat[k]!.y - flat[i]!.y) - (flat[k]!.x - flat[i]!.x) * (flat[j]!.y - flat[i]!.y) > 0;
      if (ccw === up > 0) s.idx.push(at + i, at + j, at + k);
      else s.idx.push(at + i, at + k, at + j);
    }
  }
}

/** Sợi giấy cuộn: mặt cắt vòm, hai đầu tròn. */
function cord(s: Sheet, pts: readonly Pt[], width: number, z: number, tint: Tint, lean: boolean): void {
  const w = width / 2;
  const h = Math.min(w, 1.5);
  const closed = Math.hypot(pts[0]![0] - pts[pts.length - 1]![0], pts[0]![1] - pts[pts.length - 1]![1]) < 0.05;
  const path = closed ? pts.slice(0, -1) : pts;
  const n = path.length;
  type Row = { x: number; y: number; nx: number; ny: number; k: number; tx: number; ty: number; lean: number };
  const rows: Row[] = [];
  const dir = (a: Pt, b: Pt): Pt => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  for (let i = 0; i < n; i++) {
    const p = path[i]!;
    const d1 = closed || i ? dir(path[(i + n - 1) % n]!, p) : dir(p, path[1]!);
    const d2 = closed || i < n - 1 ? dir(p, path[(i + 1) % n]!) : d1;
    const [tx, ty] = dir([0, 0], [d1[0] + d2[0], d1[1] + d2[1]]);
    const stretch = 1 / Math.max(0.6, tx * d1[0] + ty * d1[1]);
    const row: Row = { x: p[0], y: p[1], nx: -ty, ny: tx, k: stretch, tx, ty, lean: 0 };
    if (!closed && i === 0) for (const a of [1, 0.6]) rows.push({ ...row, x: p[0] - tx * w * a, y: p[1] - ty * w * a, k: Math.sqrt(Math.max(0.0004, 1 - a * a)), lean: -a });
    rows.push(row);
    if (!closed && i === n - 1) for (const a of [0.6, 1]) rows.push({ ...row, x: p[0] + tx * w * a, y: p[1] + ty * w * a, k: Math.sqrt(Math.max(0.0004, 1 - a * a)), lean: a });
  }
  const M = lean ? 4 : 5;
  const start = s.pos.length / 3;
  for (const r of rows)
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * Math.PI;
      const c = Math.cos(a);
      const e = Math.sin(a);
      const flatK = Math.min(1, r.k);
      const nn = new THREE.Vector3(r.nx * c * flatK + r.tx * r.lean, r.ny * c * flatK + r.ty * r.lean, (e * flatK * w) / h).normalize();
      s.vertex(r.x + r.nx * c * w * r.k, r.y + r.ny * c * w * r.k, z + e * h * flatK - 0.25, nn.x, nn.y, nn.z, tint);
    }
  const count = rows.length;
  for (let i = 0; i < (closed ? count : count - 1); i++)
    for (let j = 0; j < M; j++) {
      const p = start + i * (M + 1) + j;
      const q = start + ((i + 1) % count) * (M + 1) + j;
      s.idx.push(p, p + 1, q, p + 1, q + 1, q);
    }
}

/** Tranh nhiều mảnh (cả gia đình, bông lúa) tự bớt đốt vát để giữ khoảng 4k tam giác. */
const BUSY = 1350;

export function buildPaper(art: PaperArt, size: number, light = false): THREE.BufferGeometry {
  const lean = light || art.layers.reduce((n, l) => n + (l[0] === "f" ? l[4].length : l[0] === "s" ? l[4].length * 1.4 : 40), 0) > BUSY;
  const parts: THREE.BufferGeometry[] = [];
  const cream = color("paper");
  const edge = color("paper-edge");
  const rimAt = PAPER.back / 2 - PAPER.bevel * 1.2;
  const back = new Sheet();
  let low = Infinity;
  for (const b of art.back) {
    const rings = [b.outer, ...b.holes].map((r) => decode(r).map(flip));
    for (const p of rings[0]!) low = Math.min(low, p[1]);
    cut(back, rings, -PAPER.back / 2, PAPER.back / 2, 0.8, (_x, _y, z) => (Math.abs(z) > rimAt ? cream : edge), { both: true });
  }
  parts.push(back.geometry("matte"));

  const sheet = new Sheet();
  const floor = PAPER.back / 2 - 0.3;
  for (const l of art.layers) {
    if (l[0] === "f") {
      const [, level, c1, c2, ...codes] = l;
      const rings = codes.map((c) => decode(c).map(flip));
      const xs = rings[0]!.map((p) => p[0]);
      const ys = rings[0]!.map((p) => p[1]);
      const [x0, y1, w, h] = [Math.min(...xs), Math.max(...ys), Math.max(...xs) - Math.min(...xs) || 1, Math.max(...ys) - Math.min(...ys) || 1];
      const light = color(c1);
      const dark = c1 === c2 ? light.clone().multiplyScalar(0.86) : light.clone().lerp(color(c2), 0.75);
      const wall = dark.clone().multiplyScalar(0.8);
      const foot = dark.clone().multiplyScalar(0.55);
      const top = layerTop(level);
      const tint: Tint = (x, y, z, nz) => {
        if (nz > 0.9) return light.clone().lerp(dark, Math.min(1, Math.max(0, ((x - x0) / w) * 0.4 + ((y1 - y) / h) * 0.75 - 0.15)));
        return nz > 0.3 ? light.clone().lerp(dark, 0.45) : z > floor + 0.1 ? wall : foot;
      };
      cut(sheet, rings, floor, top, PAPER.bevel, tint, { lean });
    } else if (l[0] === "s") {
      const [, level, c, width, code] = l;
      const tone = color(c);
      cord(sheet, decode(code).map(flip), c === "line" ? width * 0.92 : width, level > 1 ? layerTop(level - 1) : floor, () => tone, lean);
    } else {
      const [, level, c, cx, cy, rx, ry] = l;
      const [x, y] = flip([cx, cy]);
      const bead = c === "line";
      const glint = c === "highlight" && Math.max(rx, ry) < 1.3;
      const z = level > 1 ? layerTop(level - 1) : floor;
      // Đốm sáng nằm trên lưng hạt mắt nên phải nhô cao hơn hạt.
      const tall = bead ? Math.min(rx, ry) * 0.62 : glint ? 0.5 : c === "cheek" ? 0.45 : Math.min(1.5, Math.min(rx, ry) * 0.55);
      const lift = glint ? 0.15 : 0;
      parts.push(painted(new THREE.SphereGeometry(1, rx > 2.5 ? 18 : 12, lean ? 3 : 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(rx * (bead ? 1.08 : 1), ry * (bead ? 1.12 : 1), tall).translate(x, y, z + lift), color(c), bead ? "eye" : glint ? "glint" : "paint"));
    }
  }
  if (sheet.pos.length) parts.push(sheet.geometry("matte"));

  for (const [ax, ay, bx, by] of art.wires) {
    const a = new THREE.Vector3(...flip([ax, ay]), 0);
    const b = new THREE.Vector3(...flip([bx, by]), 0);
    const g = new THREE.CylinderGeometry(0.42, 0.42, a.distanceTo(b), 8, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0);
    parts.push(painted(g, color("brass"), "brass"));
  }

  // Đế gỗ rộng vừa phần hình chạm đất.
  let left = Infinity;
  let right = -Infinity;
  for (const b of art.back)
    for (const [x, y] of decode(b.outer).map(flip))
      if (y < low + 9) {
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
  // Hình nghiêng (bàn chải): đế kéo tới dưới trọng tâm, không thì trông như sắp đổ.
  const all = art.back.flatMap((b) => decode(b.outer).map((p) => flip(p)[0]));
  const heavy = (Math.min(...all) + Math.max(...all)) / 2;
  left = Math.min(left, heavy - 5);
  right = Math.max(right, heavy + 5);
  const mid = (left + right) / 2;
  const wide = Math.min(58, Math.max(20, (right - left) * 0.9));
  const wood = box(wide, PAPER.footH, PAPER.footD, 1.5, 2).translate(mid, low + PAPER.sink - PAPER.footH / 2, 0);
  parts.push(painted(wood, color("wood"), "wood"));

  const g = mergeGeometries(parts, false);
  if (!g) throw new Error("Không gộp được mô hình giấy");
  parts.forEach((p) => p.dispose());
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  const s = size / Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y);
  g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2).scale(s, s, s);
  // Hơi xoay để thấy độ dày của bìa.
  g.rotateY(0.3);
  g.computeBoundingBox();
  const c = g.boundingBox!;
  g.translate(-(c.min.x + c.max.x) / 2, 0, -(c.min.z + c.max.z) / 2);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
