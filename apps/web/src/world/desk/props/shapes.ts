/** Hình học phụ cho đồ chơi: khối tiện, hộp bo, cánh lá có độ dày, tấm gỗ cắt theo đường cong. Mọi cạnh đều có vát. */
import * as THREE from "three";
import { mergeGeometries, mergeVertices, toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Vec3 } from "./clay";

export const TAU = Math.PI * 2;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

let fine = 1;
/** Chạy `fn` với độ mịn lưới khác: mọi hàm dựng hình bên dưới chia đốt theo nó. */
export function withDetail<T>(detail: number, fn: () => T): T {
  const before = fine;
  fine = Math.sqrt(detail);
  try {
    return fn();
  } finally {
    fine = before;
  }
}
const seg = (n: number, min: number) => Math.max(min, Math.round(n * fine));

export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const orb = (r: number, w = 18, h = 12) => new THREE.SphereGeometry(r, seg(w, 6), seg(h, 4));
/** Chỏm cầu hướng +z, phần chìm trong thân bỏ đi: mắt, đốm. */
export const dome = (w = 18, h = 6, span = 0.64) => new THREE.SphereGeometry(1, seg(w, 10), seg(h, 3), 0, TAU, 0, Math.PI * span).rotateX(Math.PI / 2);
export const rod = (r0: number, r1: number, h: number, around = 20) => new THREE.CylinderGeometry(r1, r0, h, seg(around, 8), 1, false);
export const donut = (R: number, r: number, around = 32, tube = 10, arc = TAU) => new THREE.TorusGeometry(R, r, seg(tube, 5), seg(around, 12), arc);
export const box = (w: number, h: number, d: number, r: number, round = 2) => new RoundedBoxGeometry(w, h, d, Math.min(round, seg(round, 1)), Math.min(r, w / 2.02, h / 2.02, d / 2.02));

/** Dây tròn cong mềm, hai đầu bo tròn. */
export function rope(points: readonly Vec3[], r: number, along = 18, sides = 8, closed = false): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
  const tube = new THREE.TubeGeometry(curve, seg(along, 3), r, seg(sides, 5), closed);
  if (closed) return tube;
  const caps = [0, 1].map((u) => {
    const g = new THREE.SphereGeometry(r, seg(sides, 5), 2, 0, TAU, 0, Math.PI / 2);
    const out = curve.getTangentAt(u).multiplyScalar(u ? 1 : -1);
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out)).translate(...(curve.getPointAt(u).toArray() as [number, number, number]));
  });
  const g = mergeGeometries([tube, ...caps])!;
  [tube, ...caps].forEach((p) => p.dispose());
  return g;
}

/** Khối tiện: hồ sơ [bán kính, cao] viết từ dưới lên, được làm mượt. `corners` = giữ nguyên góc (tự thêm vát trong hồ sơ). */
export function turned(profile: readonly (readonly [number, number])[], around = 32, corners = false, samples = 3): THREE.BufferGeometry {
  let v = profile.map(([x, y]) => new THREE.Vector2(Math.max(1e-4, x), y));
  if (!corners) v = new THREE.SplineCurve(v).getPoints(seg(profile.length * samples, profile.length)).map((q) => q.setX(Math.max(1e-4, q.x)));
  return new THREE.LatheGeometry(v, seg(around, 12));
}

/** Mặt cầu biến dạng: fn nhận hướng đơn vị, trả về điểm. Lưới liền, không đường nối. */
export function globe(fn: (d: THREE.Vector3) => THREE.Vector3, w = 40, h = 26): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.SphereGeometry(1, seg(w, 14), seg(h, 8));
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position as THREE.BufferAttribute;
  const d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const q = fn(d.fromBufferAttribute(p, i).normalize().clone());
    p.setXYZ(i, q.x, q.y, q.z);
  }
  g.computeVertexNormals();
  return g;
}

export interface BladeOptions {
  length: number;
  width: number;
  /** Độ dày giữa lá. */
  thick?: number;
  /** Cong về phía sau (âm: về trước). */
  bend?: number;
  /** Lõm lòng máng. */
  cup?: number;
  /** Vị trí bụng lá 0..1 và độ nhọn. */
  belly?: number;
  tip?: number;
  nu?: number;
  nv?: number;
}

/** Cánh hoa / chiếc lá: khối kín, mép mỏng tròn, gốc ở (0,0,0), mọc theo +y, mặt trước +z. */
export function blade(o: BladeOptions): THREE.BufferGeometry {
  const { length: L, width: W, thick = 0.05, bend = 0, cup = 0.15, belly = 0.45, tip = 1 } = o;
  const nu = seg(o.nu ?? 6, 3);
  const nv = seg(o.nv ?? 14, 6);
  const p = Math.log(0.5) / Math.log(belly);
  const pos: number[] = [];
  const idx: number[] = [];
  const ring = nu * 2;
  for (let j = 0; j <= nv; j++) {
    // Dồn đốt về hai đầu để chóp lá tròn, không vuông góc.
    const v = lerp(0.002, 0.998, lerp(j / nv, 0.5 - 0.5 * Math.cos((Math.PI * j) / nv), 0.75));
    const s = Math.pow(Math.sin(Math.PI * Math.pow(v, p)), v > belly ? tip : 0.8);
    for (let i = 0; i < ring; i++) {
      const a = (i / ring) * TAU;
      const x = Math.cos(a) * W * s;
      const t = Math.sin(a) * thick * Math.sqrt(s);
      const b = bend * v * v * L;
      pos.push(x, v * L * Math.cos(bend * v * 0.6), t - b + (cup * x * x) / W);
    }
  }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < ring; i++) {
      const a = j * ring + i;
      const b = j * ring + ((i + 1) % ring);
      idx.push(a, a + ring, b, b, a + ring, b + ring);
    }
  for (const [j, up] of [
    [0, false],
    [nv, true],
  ] as const) {
    const c = pos.length / 3;
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < ring; i++) {
      x += pos[(j * ring + i) * 3]! / ring;
      y += pos[(j * ring + i) * 3 + 1]! / ring;
      z += pos[(j * ring + i) * 3 + 2]! / ring;
    }
    pos.push(x, y, z);
    for (let i = 0; i < ring; i++) {
      const a = j * ring + i;
      const b = j * ring + ((i + 1) % ring);
      if (up) idx.push(b, a, c);
      else idx.push(a, b, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Tấm gỗ cắt theo hình, dày `depth`, vát tròn hai mặt; cạnh cong mịn, góc nhọn vẫn sắc. */
export function slab(shape: THREE.Shape, depth: number, bevel = 0.05, curve = 10, crease = 0.7): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: fine > 0.8 ? 2 : 1, curveSegments: seg(curve, 2), steps: 1 });
  g.translate(0, 0, -depth / 2 + bevel);
  g.deleteAttribute("uv");
  const c = toCreasedNormals(g, crease);
  g.dispose();
  return mergeVertices(c, 1e-4);
}

/** Đa giác bo góc. */
export function roundedPoly(points: readonly (readonly [number, number])[], r: number): THREE.Shape {
  const s = new THREE.Shape();
  const n = points.length;
  points.forEach((p, i) => {
    const a = points[(i + n - 1) % n]!;
    const b = points[(i + 1) % n]!;
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]);
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const q = Math.min(r, la / 2.01, lb / 2.01);
    const x0 = p[0] + ((a[0] - p[0]) * q) / la;
    const y0 = p[1] + ((a[1] - p[1]) * q) / la;
    if (i) s.lineTo(x0, y0);
    else s.moveTo(x0, y0);
    s.quadraticCurveTo(p[0], p[1], p[0] + ((b[0] - p[0]) * q) / lb, p[1] + ((b[1] - p[1]) * q) / lb);
  });
  s.closePath();
  return s;
}

export function starShape(R: number, r: number, round: number, points = 5): THREE.Shape {
  return roundedPoly(
    Array.from({ length: points * 2 }, (_, i) => {
      const a = (i * Math.PI) / points + Math.PI / 2;
      const q = i % 2 ? r : R;
      return [Math.cos(a) * q, Math.sin(a) * q] as const;
    }),
    round,
  );
}
