/**
 * Nặn đất bằng trường khoảng cách (SDF): thêm từng cục, chỗ giáp tự hàn mềm, rồi lột ra MỘT lưới liền.
 * Không có đường cắt giữa hai khối, pháp tuyến lấy thẳng từ trường nên mặt cong mịn dù ít tam giác.
 */
import * as THREE from "three";
import { simplify } from "./simplify";

export type Vec3 = readonly [number, number, number];
type Field = (x: number, y: number, z: number) => number;
export type Paint = (p: THREE.Vector3, n: THREE.Vector3, base: THREE.Color) => void;

export interface BlobOptions {
  color?: number;
  /** Bán kính hàn mềm với phần đã có. */
  k?: number;
  /** Góc xoay Euler quanh tâm cục đất. */
  rot?: Vec3;
  /** Có thêm bản đối xứng qua mặt x = 0 (đặt tâm ở x > 0). */
  mirror?: boolean;
}

interface Blob {
  field: Field;
  center: Vec3;
  reach: number;
  k: number;
  color: THREE.Color;
  cut: boolean;
  mirror: boolean;
}

export interface Hit {
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

const hypot3 = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);

function ellipsoid(r: Vec3): Field {
  const [a, b, c] = r;
  if (a === b && b === c) return (x, y, z) => hypot3(x, y, z) - a;
  const small = Math.min(a, b, c);
  return (x, y, z) => {
    const k0 = hypot3(x / a, y / b, z / c);
    const k1 = hypot3(x / (a * a), y / (b * b), z / (c * c));
    return k1 < 1e-6 ? -small : (k0 * (k0 - 1)) / k1;
  };
}

/** Đĩa bầu dục dày 2t, mép tròn đều: hợp cho tai, vây. */
function pad(rx: number, ry: number, t: number): Field {
  const small = Math.min(rx, ry);
  return (x, y, z) => {
    const k0 = Math.hypot(x / rx, y / ry);
    const k1 = Math.hypot(x / (rx * rx), y / (ry * ry));
    const q = k1 < 1e-6 ? -small : (k0 * (k0 - 1)) / k1;
    return (q > 0 ? Math.hypot(q, z) : Math.abs(z)) - t;
  };
}

/** Que tròn hai đầu to nhỏ khác nhau, toạ độ tính từ đầu a. */
function roundCone(b: Vec3, r1: number, r2: number): Field {
  const [bx, by, bz] = b;
  const l2 = bx * bx + by * by + bz * bz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1 / l2;
  return (x, y, z) => {
    const yy = x * bx + y * by + z * bz;
    const zz = yy - l2;
    const qx = x * l2 - bx * yy;
    const qy = y * l2 - by * yy;
    const qz = z * l2 - bz * yy;
    const x2 = qx * qx + qy * qy + qz * qz;
    const y2 = yy * yy * l2;
    const z2 = zz * zz * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
}

const roundBox = (h: Vec3, r: number): Field => (x, y, z) => {
  const qx = Math.abs(x) - h[0] + r;
  const qy = Math.abs(y) - h[1] + r;
  const qz = Math.abs(z) - h[2] + r;
  return hypot3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r;
};

function place(field: Field, p: Vec3, rot?: Vec3): Field {
  const [px, py, pz] = p;
  if (!rot) return (x, y, z) => field(x - px, y - py, z - pz);
  const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])).transpose().elements as unknown as number[];
  const [m0, m1, m2, , m4, m5, m6, , m8, m9, m10] = e as [number, number, number, number, number, number, number, number, number, number, number];
  return (x, y, z) => {
    const dx = x - px;
    const dy = y - py;
    const dz = z - pz;
    return field(m0 * dx + m4 * dy + m8 * dz, m1 * dx + m5 * dy + m9 * dz, m2 * dx + m6 * dy + m10 * dz);
  };
}

export class Clay {
  private blobs: Blob[] = [];
  private painter: Paint | null = null;
  private spots: { at: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3; dir: THREE.Vector3; soft: number; color: THREE.Color }[] = [];

  constructor(
    private readonly baseColor: number,
    private readonly softness = 0.12,
  ) {}

  private push(field: Field, center: Vec3, reach: number, o: BlobOptions, cut = false): this {
    this.blobs.push({ field, center, reach, k: o.k ?? this.softness, color: new THREE.Color(o.color ?? this.baseColor), cut, mirror: !!o.mirror });
    return this;
  }

  ball(p: Vec3, r: number | Vec3, o: BlobOptions = {}): this {
    const v: Vec3 = typeof r === "number" ? [r, r, r] : r;
    return this.push(place(ellipsoid(v), p, o.rot), p, Math.max(...v), o);
  }

  /** Đĩa bầu dục mặt hướng +z trước khi xoay; r là bán kính ngoài, t là nửa độ dày. */
  pad(p: Vec3, r: readonly [number, number], t: number, o: BlobOptions = {}): this {
    return this.push(place(pad(r[0] - t, r[1] - t, t), p, o.rot), p, Math.max(...r), o);
  }

  limb(a: Vec3, b: Vec3, ra: number, rb: number, o: BlobOptions = {}): this {
    const d: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    return this.push(place(roundCone(d, ra, rb), a), a, hypot3(...d) + Math.max(ra, rb), o);
  }

  /** Dây cong mềm qua các điểm, bán kính đổi dần. */
  rope(points: readonly Vec3[], radii: readonly number[], o: BlobOptions = {}, steps = 9): this {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const radius = (u: number) => {
      const s = u * (radii.length - 1);
      const i = Math.min(radii.length - 2, Math.floor(s));
      return radii[i]! + (radii[i + 1]! - radii[i]!) * (s - i);
    };
    const parts: { f: Field; x: number; y: number; z: number; r: number }[] = [];
    const start = points[0]!;
    let reach = 0;
    for (let i = 0; i < steps; i++) {
      const a = curve.getPoint(i / steps).toArray() as unknown as Vec3;
      const b = curve.getPoint((i + 1) / steps).toArray() as unknown as Vec3;
      const ra = radius(i / steps);
      const rb = radius((i + 1) / steps);
      parts.push({
        f: place(roundCone([b[0] - a[0], b[1] - a[1], b[2] - a[2]], ra, rb), a),
        x: (a[0] + b[0]) / 2,
        y: (a[1] + b[1]) / 2,
        z: (a[2] + b[2]) / 2,
        r: hypot3(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + Math.max(ra, rb),
      });
      reach = Math.max(reach, hypot3(b[0] - start[0], b[1] - start[1], b[2] - start[2]) + Math.max(...radii));
    }
    const field: Field = (x, y, z) => {
      let d = Infinity;
      for (const s of parts) if (hypot3(x - s.x, y - s.y, z - s.z) - s.r < d) d = Math.min(d, s.f(x, y, z));
      return d;
    };
    return this.push(field, start, reach, o);
  }

  box(p: Vec3, half: Vec3, round: number, o: BlobOptions = {}): this {
    return this.push(place(roundBox(half, round), p, o.rot), p, hypot3(...half), o);
  }

  /** Khoét mềm một hõm hình bầu dục. */
  carve(p: Vec3, r: number | Vec3, o: BlobOptions = {}): this {
    const v: Vec3 = typeof r === "number" ? [r, r, r] : r;
    return this.push(place(ellipsoid(v), p, o.rot), p, 0, o, true);
  }

  /** Gọt phẳng đáy tại độ cao y, mép bo mềm. */
  flatten(y: number, k = 0.06): this {
    return this.push((_x, py) => py - y, [0, y, 0], 0, { k }, true);
  }

  paint(fn: Paint): this {
    this.painter = fn;
    return this;
  }

  distance = (x: number, y: number, z: number): number => this.fold(this.blobs, x, y, z);

  private fold(blobs: readonly Blob[], x: number, y: number, z: number): number {
    let d = Infinity;
    for (const b of blobs) {
      const q = b.field(b.mirror ? Math.abs(x) : x, y, z);
      if (d === Infinity) {
        d = q;
        continue;
      }
      const other = b.cut ? -q : q;
      const h = b.k > 0 ? Math.max(b.k - Math.abs(d - other), 0) / b.k : 0;
      const soft = (h * h * b.k) / 4;
      d = b.cut ? Math.max(d, other) + soft : Math.min(d, other) - soft;
    }
    return d;
  }

  /** Chỉ các cục đất có ảnh hưởng trong hình cầu tâm (x,y,z): phần lớn phép tính bỏ được nhờ bước này. */
  private nearby(x: number, y: number, z: number, radius: number): Blob[] {
    const d = this.distance(x, y, z);
    const slack = radius * 2.6;
    return this.blobs.filter((b, i) => {
      if (i === 0) return true;
      const q = b.field(b.mirror ? Math.abs(x) : x, y, z);
      return b.cut ? -q > d - b.k - slack : q < d + b.k + slack;
    });
  }

  normal(p: THREE.Vector3, e: number, out = new THREE.Vector3(), blobs: readonly Blob[] = this.blobs): THREE.Vector3 {
    const f = (x: number, y: number, z: number) => this.fold(blobs, x, y, z);
    out.set(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e));
    return out.lengthSq() > 0 ? out.normalize() : out.set(0, 1, 0);
  }

  colorAt(p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color): THREE.Color {
    let d = Infinity;
    for (const b of this.blobs) {
      if (b.cut) continue;
      const q = b.field(b.mirror ? Math.abs(p.x) : p.x, p.y, p.z);
      if (d === Infinity) {
        d = q;
        out.copy(b.color);
        continue;
      }
      // Màu hoà rộng hơn chỗ hàn một chút để ranh giới không lộ răng cưa của lưới.
      const k = Math.max(b.k, 0.05);
      const t = Math.min(1, Math.max(0, 0.5 + (d - q) / (2 * k)));
      out.lerp(b.color, t * t * (3 - 2 * t));
      d = Math.min(d, q);
    }
    this.painter?.(p, n, out);
    for (const s of this.spots) {
      const facing = -n.dot(s.dir);
      if (facing < 0.05) continue;
      const dx = p.x - s.at.x;
      const dy = p.y - s.at.y;
      const dz = p.z - s.at.z;
      const u = Math.hypot(dx * s.x.x + dy * s.x.y + dz * s.x.z, dx * s.y.x + dy * s.y.y + dz * s.y.z);
      if (u >= 1) continue;
      const w = Math.min(1, (1 - u) / s.soft);
      out.lerp(s.color, w * w * (3 - 2 * w) * Math.min(1, facing * 4));
    }
    return out;
  }

  /** Chấm màu bầu dục phun lên mặt đất nhìn từ hướng `dir`; mép mờ dần (soft 0..1). Nằm trong màu đỉnh, không thêm tam giác. */
  spot(at: Vec3, dir: Vec3, rx: number, ry: number, color: number, soft = 1, turn = 0): this {
    const d = new THREE.Vector3(...dir).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().negate());
    const axis = (a: number, r: number) => new THREE.Vector3(Math.cos(a), Math.sin(a), 0).applyQuaternion(q).multiplyScalar(1 / r);
    this.spots.push({ at: new THREE.Vector3(...at), x: axis(turn, rx), y: axis(turn + Math.PI / 2, ry), dir: d, soft: Math.max(0.05, soft), color: new THREE.Color(color) });
    return this;
  }

  /** Bắn một tia vào khối đất: dùng để đặt mắt, má, miệng đúng trên mặt cong. */
  hit(from: Vec3, dir: Vec3): Hit {
    const d = new THREE.Vector3(...dir).normalize();
    const p = new THREE.Vector3(...from);
    const near = p.clone();
    let best = Infinity;
    for (let i = 0, gone = 0; i < 90 && gone < 12; i++) {
      const q = this.distance(p.x, p.y, p.z);
      if (Math.abs(q) < best) {
        best = Math.abs(q);
        near.copy(p);
      }
      if (best < 5e-4) break;
      p.addScaledVector(d, q * 0.8);
      gone += q * 0.8;
    }
    // Tia trượt ra ngoài mép: lấy điểm gần nhất trên mặt đất, không để đỉnh bay đi mất.
    const n = new THREE.Vector3();
    for (let i = 0; i < 6 && best >= 5e-4; i++) near.addScaledVector(this.normal(near, 0.01, n), -this.distance(near.x, near.y, near.z));
    return { point: near, normal: this.normal(near, 0.01) };
  }

  /** Lột lưới (surface nets) với bước lưới `cell`, kéo từng đỉnh về đúng mặt, rồi gộp chỗ phẳng cho mật độ còn như lưới bước `goal.cell`. */
  geometry(cell: number, goal: { cell: number; detail: number; budget?: (want: number) => number }): THREE.BufferGeometry {
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const b of this.blobs) {
      if (b.cut) continue;
      for (const s of b.mirror ? [1, -1] : [1]) {
        b.center.forEach((c, i) => {
          const v = i === 0 ? c * s : c;
          lo[i] = Math.min(lo[i]!, v - b.reach - b.k * 0.3);
          hi[i] = Math.max(hi[i]!, v + b.reach + b.k * 0.3);
        });
      }
    }
    const B = 4;
    const dim = lo.map((l, i) => Math.ceil((hi[i]! - l) / cell / B + 1) * B) as [number, number, number];
    const org = lo.map((l, i) => (l + hi[i]!) / 2 - (dim[i]! * cell) / 2 + cell * 0.013) as [number, number, number];
    const [nx, ny, nz] = dim;
    const val = new Float32Array(nx * ny * nz);
    const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
    const far = cell * B * 0.87 * 1.7;
    const [bx, by] = [nx / B, ny / B];
    const active: (Blob[] | undefined)[] = [];
    const blockOf = (i: number, j: number, k: number) => ((i / B) | 0) + bx * (((j / B) | 0) + by * ((k / B) | 0));
    for (let k = 0; k < nz; k += B)
      for (let j = 0; j < ny; j += B)
        for (let i = 0; i < nx; i += B) {
          const half = (B - 1) / 2;
          const mid = this.distance(org[0] + (i + half) * cell, org[1] + (j + half) * cell, org[2] + (k + half) * cell);
          const skip = Math.abs(mid) > far;
          const list = skip ? this.blobs : this.nearby(org[0] + (i + half) * cell, org[1] + (j + half) * cell, org[2] + (k + half) * cell, cell * (half + 1.5) * 1.75);
          if (!skip) active[blockOf(i, j, k)] = list;
          for (let c = k; c < k + B; c++)
            for (let b = j; b < j + B; b++)
              for (let a = i; a < i + B; a++) val[at(a, b, c)] = skip ? mid : this.fold(list, org[0] + a * cell, org[1] + b * cell, org[2] + c * cell);
        }

    const index = new Int32Array(nx * ny * nz).fill(-1);
    const pos: number[] = [];
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let k = 0; k < nz - 1; k++)
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          let count = 0;
          p.set(0, 0, 0);
          const edge = (a: number, b: number, ax: number, ay: number, az: number, dx: number, dy: number, dz: number) => {
            const va = val[a]!;
            const vb = val[b]!;
            if (va < 0 === vb < 0) return;
            const t = va / (va - vb);
            p.x += ax + dx * t;
            p.y += ay + dy * t;
            p.z += az + dz * t;
            count++;
          };
          for (let u = 0; u < 2; u++)
            for (let v = 0; v < 2; v++) {
              edge(at(i, j + u, k + v), at(i + 1, j + u, k + v), 0, u, v, 1, 0, 0);
              edge(at(i + u, j, k + v), at(i + u, j + 1, k + v), u, 0, v, 0, 1, 0);
              edge(at(i + u, j + v, k), at(i + u, j + v, k + 1), u, v, 0, 0, 0, 1);
            }
          if (!count) continue;
          p.multiplyScalar(1 / count);
          p.set(org[0] + (i + p.x) * cell, org[1] + (j + p.y) * cell, org[2] + (k + p.z) * cell);
          const list = active[blockOf(i, j, k)] ?? this.blobs;
          for (let it = 0; it < 2; it++) {
            const d = this.fold(list, p.x, p.y, p.z);
            this.normal(p, cell * 0.2, n, list);
            p.addScaledVector(n, -Math.max(-cell * 0.5, Math.min(cell * 0.5, d)));
          }
          index[at(i, j, k)] = pos.length / 3;
          pos.push(p.x, p.y, p.z);
        }

    const tri: number[] = [];
    const dist2 = (a: number, b: number) => (pos[a * 3]! - pos[b * 3]!) ** 2 + (pos[a * 3 + 1]! - pos[b * 3 + 1]!) ** 2 + (pos[a * 3 + 2]! - pos[b * 3 + 2]!) ** 2;
    const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      const [q, s] = flip ? [d, b] : [b, d];
      if (dist2(a, c) <= dist2(q, s)) tri.push(a, q, c, a, c, s);
      else tri.push(a, q, s, q, c, s);
    };
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const inside = val[at(i, j, k)]! < 0;
          if (inside !== val[at(i + 1, j, k)]! < 0) quad(index[at(i, j - 1, k - 1)]!, index[at(i, j, k - 1)]!, index[at(i, j, k)]!, index[at(i, j - 1, k)]!, !inside);
          if (inside !== val[at(i, j + 1, k)]! < 0) quad(index[at(i - 1, j, k - 1)]!, index[at(i - 1, j, k)]!, index[at(i, j, k)]!, index[at(i, j, k - 1)]!, !inside);
          if (inside !== val[at(i, j, k + 1)]! < 0) quad(index[at(i - 1, j - 1, k)]!, index[at(i, j - 1, k)]!, index[at(i, j, k)]!, index[at(i - 1, j, k)]!, !inside);
        }

    const nor: number[] = [];
    const col: number[] = [];
    const c = new THREE.Color();
    const listAt = (q: THREE.Vector3) => active[blockOf(Math.max(0, (q.x - org[0]) / cell), Math.max(0, (q.y - org[1]) / cell), Math.max(0, (q.z - org[2]) / cell))] ?? this.blobs;
    for (let i = 0; i < pos.length; i += 3) {
      p.set(pos[i]!, pos[i + 1]!, pos[i + 2]!);
      this.normal(p, cell * 0.35, n, listAt(p)).toArray(nor, i);
      this.colorAt(p, n, c).toArray(col, i);
    }
    const want = (tri.length / 3) * (cell / goal.cell) ** 2 * goal.detail;
    const target = goal.budget?.(want) ?? want;
    const m = simplify({ pos, nor, col, tri }, target, (x, y, z, out) => {
      p.set(x, y, z);
      const list = listAt(p);
      for (let it = 0; it < 2; it++) {
        const d = this.fold(list, p.x, p.y, p.z);
        p.addScaledVector(this.normal(p, cell * 0.35, n, list), -d);
      }
      this.colorAt(p, n, c);
      out[0] = p.x;
      out[1] = p.y;
      out[2] = p.z;
      out[3] = n.x;
      out[4] = n.y;
      out[5] = n.z;
      out[6] = c.r;
      out[7] = c.g;
      out[8] = c.b;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(m.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(m.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(m.col, 3));
    g.setIndex(m.tri);
    return g;
  }
}
