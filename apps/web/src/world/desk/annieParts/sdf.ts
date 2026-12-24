/**
 * Nặn khối bằng trường khoảng cách (SDF) rồi phủ lưới mịn. Nhờ vậy tóc, đầu, áo là MỘT mặt liền:
 * hai khối hàn vào nhau bằng `smin`, khoét bằng `smax`, không bao giờ thấy đường cắt giữa hai mặt.
 */
import * as THREE from "three";

export type Field = (x: number, y: number, z: number) => number;

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Hợp mềm: chỗ giao được bo với bề rộng k. */
export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * h * k) / 6;
};
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

export function ellipsoid(x: number, y: number, z: number, rx: number, ry: number, rz: number): number {
  const k0 = Math.hypot(x / rx, y / ry, z / rz);
  const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 < 1e-6 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
}

/** Viên nang có hai đầu to nhỏ khác nhau (xấp xỉ, đủ cho khối nặn). */
export function capsule(
  x: number, y: number, z: number,
  a: readonly [number, number, number], b: readonly [number, number, number],
  ra: number, rb: number,
): number {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz));
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - mix(ra, rb, t);
}

const EPS = 0.004;
/** Hướng dốc của trường tại một điểm (4 mẫu tứ diện). */
export function gradient(f: Field, x: number, y: number, z: number, out: THREE.Vector3, e = EPS): THREE.Vector3 {
  const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e);
  return out.set(a - b - c + d, -a - b + c + d, -a + b - c + d).divideScalar(4 * e);
}

export interface MeshOptions {
  min: readonly [number, number, number];
  max: readonly [number, number, number];
  cell: number;
  /** Bỏ tam giác nằm khuất hẳn (vd mặt trong của tóc). */
  hidden?: Field;
  /** Biên độ lấy mẫu pháp tuyến: lớn hơn = khối mềm hơn. */
  normalEps?: number;
}

/** Số ô mỗi khối con; khối nào chắc chắn không có mặt thì bỏ qua, nên nặn nhanh. */
const BLOCK = 4;
/** Trường không phải khoảng cách tuyệt đối: chừa hệ số an toàn khi bỏ qua khối. */
const LIPSCHITZ = 1.7;

/** Phủ lưới (surface nets), kéo đỉnh về đúng mặt cong rồi dàn đều, pháp tuyến lấy từ trường nên không gợn. */
export function meshField(f: Field, o: MeshOptions): THREE.BufferGeometry {
  const { min, cell } = o;
  const n = [0, 1, 2].map((i) => Math.ceil((o.max[i]! - min[i]!) / cell / BLOCK) * BLOCK) as [number, number, number];
  const [nx, ny, nz] = n;
  const sx = nx + 1, sxy = sx * (ny + 1);
  const val = new Float32Array(sxy * (nz + 1)).fill(NaN);
  const at = (i: number, j: number, k: number) => {
    const q = i + j * sx + k * sxy;
    const v = val[q]!;
    if (v === v) return v;
    return (val[q] = f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell));
  };
  const vert = new Int32Array(sxy * (nz + 1)).fill(-1);
  const pos: number[] = [];
  const cells: number[] = [];
  const reach = BLOCK * cell * 0.5 * Math.sqrt(3) * LIPSCHITZ;
  const corner = new Float32Array(8);
  const half = (BLOCK * cell) / 2;

  for (let bk = 0; bk < nz; bk += BLOCK) for (let bj = 0; bj < ny; bj += BLOCK) for (let bi = 0; bi < nx; bi += BLOCK) {
    if (Math.abs(f(min[0] + bi * cell + half, min[1] + bj * cell + half, min[2] + bk * cell + half)) > reach) continue;
    for (let k = bk; k < bk + BLOCK; k++) for (let j = bj; j < bj + BLOCK; j++) for (let i = bi; i < bi + BLOCK; i++) {
      let inside = 0;
      for (let c = 0; c < 8; c++) {
        corner[c] = at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2));
        if (corner[c]! < 0) inside++;
      }
      if (inside === 0 || inside === 8) continue;
      let x = 0, y = 0, z = 0, m = 0;
      for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) {
        if (c & bit) continue;
        const a = corner[c]!, b = corner[c | bit]!;
        if (a < 0 === b < 0) continue;
        const t = a / (a - b);
        x += (c & 1) + (bit === 1 ? t : 0);
        y += ((c >> 1) & 1) + (bit === 2 ? t : 0);
        z += (c >> 2) + (bit === 4 ? t : 0);
        m++;
      }
      vert[i + j * sx + k * sxy] = pos.length / 3;
      cells.push(i, j, k);
      pos.push(min[0] + (i + x / m) * cell, min[1] + (j + y / m) * cell, min[2] + (k + z / m) * cell);
    }
  }

  const quads: number[] = [];
  const step = [1, sx, sxy];
  for (let c = 0; c < cells.length; c += 3) {
    const ijk = [cells[c]!, cells[c + 1]!, cells[c + 2]!];
    const base = ijk[0]! + ijk[1]! * sx + ijk[2]! * sxy;
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3;
      if (!ijk[u] || !ijk[v]) continue;
      const a = val[base]!, b = val[base + step[ax]!]!;
      if (a < 0 === b < 0) continue;
      const q = [base, base - step[u]!, base - step[u]! - step[v]!, base - step[v]!].map((w) => vert[w]!);
      if (q.some((w) => w < 0)) continue;
      if (a < 0) quads.push(q[0]!, q[1]!, q[2]!, q[3]!);
      else quads.push(q[3]!, q[2]!, q[1]!, q[0]!);
    }
  }

  const P = new Float32Array(pos);
  relax(f, P, quads, cell);
  return toGeometry(f, P, quads, o);
}

const ROUNDS = 3;
/** Dàn đều đỉnh theo láng giềng rồi kéo về mặt cong, lặp vài lượt. */
function relax(f: Field, P: Float32Array, quads: number[], cell: number) {
  const N = P.length / 3;
  const g = new THREE.Vector3();
  const project = (times: number) => {
    for (let i = 0; i < N; i++) {
      for (let s = 0; s < times; s++) {
        const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!;
        gradient(f, x, y, z, g);
        const l = Math.max(0.25, g.lengthSq());
        const d = clamp(f(x, y, z) / l, -cell, cell);
        P[i * 3] = x - g.x * d;
        P[i * 3 + 1] = y - g.y * d;
        P[i * 3 + 2] = z - g.z * d;
      }
    }
  };
  project(2);
  const sum = new Float32Array(P.length);
  const cnt = new Uint8Array(N);
  for (let round = 0; round < ROUNDS; round++) {
    sum.fill(0);
    cnt.fill(0);
    for (let q = 0; q < quads.length; q += 4) for (let e = 0; e < 4; e++) {
      const a = quads[q + e]!, b = quads[q + ((e + 1) % 4)]!;
      for (let c = 0; c < 3; c++) sum[a * 3 + c]! += P[b * 3 + c]!;
      cnt[a]!++;
    }
    for (let i = 0; i < N; i++) {
      const m = cnt[i]!;
      if (m < 3) continue;
      const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!;
      // chỉ trượt trong mặt tiếp xúc: mép bo hẹp không bị kéo mòn thành răng cưa
      gradient(f, x, y, z, g, cell * 0.4).normalize();
      const dx = sum[i * 3]! / m - x, dy = sum[i * 3 + 1]! / m - y, dz = sum[i * 3 + 2]! / m - z;
      const dn = dx * g.x + dy * g.y + dz * g.z;
      P[i * 3] = x + 0.55 * (dx - g.x * dn);
      P[i * 3 + 1] = y + 0.55 * (dy - g.y * dn);
      P[i * 3 + 2] = z + 0.55 * (dz - g.z * dn);
    }
    project(round === ROUNDS - 1 ? 2 : 1);
  }
}

function toGeometry(f: Field, P: Float32Array, quads: number[], o: MeshOptions): THREE.BufferGeometry {
  const N = P.length / 3;
  const g = new THREE.Vector3();
  const hide = o.hidden ? Float32Array.from({ length: N }, (_, i) => o.hidden!(P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!)) : null;
  const used = new Int32Array(N).fill(-1);
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const take = (i: number) => {
    if (used[i]! >= 0) return used[i]!;
    const x = P[i * 3]!, y = P[i * 3 + 1]!, z = P[i * 3 + 2]!;
    gradient(f, x, y, z, g, o.normalEps ?? o.cell * 0.3).normalize();
    pos.push(x, y, z);
    nor.push(g.x, g.y, g.z);
    return (used[i] = pos.length / 3 - 1);
  };
  const d2 = (a: number, b: number) => (P[a * 3]! - P[b * 3]!) ** 2 + (P[a * 3 + 1]! - P[b * 3 + 1]!) ** 2 + (P[a * 3 + 2]! - P[b * 3 + 2]!) ** 2;
  for (let q = 0; q < quads.length; q += 4) {
    const [a, b, c, d] = [quads[q]!, quads[q + 1]!, quads[q + 2]!, quads[q + 3]!];
    if (hide && hide[a]! < 0 && hide[b]! < 0 && hide[c]! < 0 && hide[d]! < 0) continue;
    const [A, B, C, D] = [take(a), take(b), take(c), take(d)];
    if (d2(a, c) < d2(b, d)) idx.push(A, B, C, A, C, D);
    else idx.push(A, B, D, B, C, D);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}

/** Đi từ ngoài vào theo hướng (dx,dy,dz) quanh tâm, trả về bán kính chạm mặt. */
export function rayRadius(f: Field, dx: number, dy: number, dz: number, from = 1.7): number {
  let r = from;
  for (let i = 0; i < 40; i++) {
    const d = f(dx * r, dy * r, dz * r);
    r -= d * 0.8;
    if (Math.abs(d) < 1e-4) break;
  }
  return r;
}

/**
 * Lưới toả tia cho khối "nhìn thấy hết từ một tâm" (đầu, giày): ít tam giác, vòng đều, mịn hơn meshField.
 * `pole` là hướng dày lưới nhất; `end` là góc phủ tính từ đó; `crowd` > 1 dồn vòng về phía pole.
 */
export function radialMesh(
  f: Field,
  o: { center?: readonly [number, number, number]; pole: THREE.Vector3; seg: number; rings: number; end?: number; crowd?: number; from?: number; normalEps?: number },
): THREE.BufferGeometry {
  const { seg, rings } = o;
  const [cx, cy, cz] = o.center ?? [0, 0, 0];
  const local: Field = (x, y, z) => f(x + cx, y + cy, z + cz);
  const end = o.end ?? Math.PI;
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), o.pole.clone().normalize());
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const d = new THREE.Vector3(), n = new THREE.Vector3();
  const put = (theta: number, a: number) => {
    d.set(Math.sin(theta) * Math.cos(a), Math.sin(theta) * Math.sin(a), Math.cos(theta)).applyQuaternion(turn);
    d.multiplyScalar(rayRadius(local, d.x, d.y, d.z, o.from));
    gradient(local, d.x, d.y, d.z, n, o.normalEps ?? 0.012).normalize();
    pos.push(d.x + cx, d.y + cy, d.z + cz);
    nor.push(n.x, n.y, n.z);
  };
  put(0, 0);
  for (let r = 1; r <= rings; r++) for (let i = 0; i < seg; i++) put(end * 0.9999 * Math.pow(r / rings, o.crowd ?? 1), (i / seg) * Math.PI * 2);
  for (let i = 0; i < seg; i++) idx.push(0, 1 + i, 1 + ((i + 1) % seg));
  for (let r = 0; r + 1 < rings; r++) for (let i = 0; i < seg; i++) {
    const a = 1 + r * seg + i, b = 1 + r * seg + ((i + 1) % seg);
    idx.push(a, a + seg, b, b, a + seg, b + seg);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
