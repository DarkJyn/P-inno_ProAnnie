/** Ráp một món đồ chơi: các khối đất nặn và hình phụ gộp thành một lưới, tô bóng khe (AO) ngay trong màu đỉnh. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Clay, type Hit, type Vec3 } from "./clay";
import { FINISH, type Finish, type FinishName } from "./material";
import { TAU, dome, donut, orb, smooth } from "./shapes";

export interface Placement {
  p?: Vec3;
  r?: Vec3;
  /** Quay quanh trục đứng SAU khi đã xoay r (xếp cánh, xếp lá thành vòng). */
  spin?: number;
  s?: number | Vec3;
  finish?: FinishName;
  /** Tối dần về chân khối 0..1. */
  shade?: number;
}

export type Tint = number | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color);

export interface FaceOptions {
  /** Tâm mặt (điểm bắn tia) và nửa khoảng cách hai mắt. */
  at: Vec3;
  gap: number;
  eye?: number;
  /** Miệng cười: nửa bề ngang; 0 = không có. */
  smile?: number;
  smileY?: number;
  cheeks?: number;
  cheekY?: number;
  cheekGap?: number;
  blush?: number;
  ink?: number;
}

/** Trần tam giác một món ở detail 1. */
const BUDGET = 4300;
const INK = 0x2b1b1a;
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

export class Toy {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly clays: { clay: Clay; cell: number; finish: FinishName }[] = [];

  /** detail < 1: lưới thưa hơn, dùng khi cảnh có nhiều bản. */
  constructor(
    readonly detail = 1,
    private readonly aoReach = 0.22,
  ) {}

  private push(g: THREE.BufferGeometry, finish: Finish): void {
    const n = g.attributes.position!.count;
    const fin = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) fin.set(finish, i * 3);
    g.setAttribute("aFinish", new THREE.BufferAttribute(fin, 3));
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color", "aFinish"].includes(k)) g.deleteAttribute(k);
    if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
    this.parts.push(g);
  }

  /** `cell`: cỡ tam giác trung bình muốn có. Lưới chỉ được lột trong build() nên vẫn phun màu thêm sau lời gọi này được. */
  clay(c: Clay, cell: number, finish: FinishName = "clay"): this {
    this.clays.push({ clay: c, cell, finish });
    return this;
  }

  /** Tam giác của các hình phụ đã ráp (chưa tính khối đất). */
  triangles(): number {
    return this.parts.reduce((n, g) => n + g.index!.count / 3, 0);
  }

  /** Phần ngân sách dành cho hình phụ: có khối đất thì phải chừa chỗ cho đất. */
  get room(): number {
    return this.clays.length ? BUDGET * 0.75 : BUDGET;
  }

  discard(): void {
    this.parts.forEach((g) => g.dispose());
    this.parts.length = 0;
  }

  private bake(): void {
    // Phần đất chỉ được dùng chỗ còn lại của ngân sách; simplify() bỏ tam giác ở vùng phẳng trước nên dáng không đổi.
    let left = BUDGET * this.detail - this.triangles();
    this.clays.forEach(({ clay, cell, finish }, i) => {
      const room = left / (this.clays.length - i);
      const g = clay.geometry(cell * 0.72, { cell: cell * 1.3, detail: this.detail, budget: (want) => Math.min(want, Math.max(want * 0.62, room)) });
      left -= g.index!.count / 3;
      this.push(g, FINISH[finish]);
    });
  }

  add(g: THREE.BufferGeometry, tint: Tint, o: Placement = {}): this {
    const n = g.attributes.position!.count;
    const col = new Float32Array(n * 3);
    const c = new THREE.Color();
    const p = new THREE.Vector3();
    const v = new THREE.Vector3();
    g.computeBoundingBox();
    const y0 = g.boundingBox!.min.y;
    const dy = g.boundingBox!.max.y - y0 || 1;
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(g.attributes.position as THREE.BufferAttribute, i);
      v.fromBufferAttribute(g.attributes.normal as THREE.BufferAttribute, i);
      if (typeof tint === "number") c.set(tint);
      else c.copy(tint(p, v));
      if (o.shade) c.multiplyScalar(1 - o.shade * (1 - smooth(0, 0.6, (p.y - y0) / dy)));
      c.toArray(col, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const s = o.s ?? 1;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...(o.p ?? [0, 0, 0])),
      new THREE.Quaternion().setFromAxisAngle(Y, o.spin ?? 0).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r ?? [0, 0, 0])))),
      typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
    );
    g.applyMatrix4(m);
    if (m.determinant() < 0 && g.index) {
      const a = g.index.array as Uint16Array | Uint32Array;
      for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1]!, a[i]!];
    }
    this.push(g, FINISH[o.finish ?? "clay"]);
    return this;
  }

  /** Mắt hạt nhựa bóng, gắn vuông góc mặt cong, có hai đốm sáng. */
  eye(hit: Hit, r: number, o: { ink?: number; tall?: number; white?: number } = {}): this {
    const q = new THREE.Quaternion().setFromUnitVectors(Z, hit.normal.clone().lerp(Z, 0.35).normalize());
    const e = new THREE.Euler().setFromQuaternion(q);
    const rot: Vec3 = [e.x, e.y, e.z];
    const at = (x: number, y: number, z: number): Vec3 => {
      const v = new THREE.Vector3(x, y, z).applyQuaternion(q).add(hit.point);
      return [v.x, v.y, v.z];
    };
    const tall = o.tall ?? 1.18;
    let lift = 0;
    if (o.white) {
      this.add(dome(18, 6), 0xfff8ea, { p: at(0, 0, 0), r: rot, s: [r * o.white, r * o.white * 1.06, r * 0.7], finish: "gloss" });
      lift = r * 0.36;
    }
    this.add(dome(16, 6), o.ink ?? INK, { p: at(0, 0, lift), r: rot, s: [r, r * tall, r * 0.55], finish: "eye" });
    this.add(dome(10, 3, 0.5), 0xffffff, { p: at(-r * 0.3, r * 0.42 * tall, lift + r * 0.42), r: rot, s: [r * 0.3, r * 0.32, r * 0.16], finish: "glint" });
    this.add(dome(10, 3, 0.5), 0xffffff, { p: at(r * 0.32, -r * 0.4 * tall, lift + r * 0.42), r: rot, s: [r * 0.14, r * 0.14, r * 0.1], finish: "glint" });
    return this;
  }

  /** Mảng màu phun lên đất (má hồng, bụng, lòng tai). Mảng quá nhỏ so với lưới thì thành một nút đất dẹt. */
  patch(c: Clay, at: Vec3, dir: Vec3, rx: number, ry: number, color: number, soft = 1, turn = 0, finish: FinishName = "clay"): this {
    if (soft === 1) return this.blush(c, at, dir, rx, ry, color);
    if (Math.min(rx, ry) >= 0.06) {
      c.spot(at, dir, rx, ry, color, soft, turn);
      return this;
    }
    const h = c.hit(at, dir);
    const q = new THREE.Quaternion().setFromUnitVectors(Z, h.normal).multiply(new THREE.Quaternion().setFromAxisAngle(Z, turn));
    const e = new THREE.Euler().setFromQuaternion(q);
    return this.add(orb(1, 12, 6), color, { p: [h.point.x, h.point.y, h.point.z], r: [e.x, e.y, e.z], s: [rx * 0.85, ry * 0.85, 0.014], finish });
  }

  /**
   * Má hồng: lưới tròn nhỏ ôm sát mặt đất, tâm đậm, mép đúng bằng màu nền nên không thấy viền.
   * Phun thẳng vào đỉnh thân thì vệt màu bị méo theo tam giác.
   */
  private blush(c: Clay, at: Vec3, dir: Vec3, rx: number, ry: number, color: number): this {
    return this.wrap(c, at, dir, rx, ry, 0, (u, under, ink) => under.lerp(ink, 0.9 * (1 - smooth(0.1, 1, u))), (u) => 0.008 * (1 - u * u) + 0.002, color);
  }

  /** Miếng đất cán mỏng dán theo mặt cong, mép tròn sắc nét: vằn, đốm, mảnh mai. `outline(góc)` cho hình bất kỳ (lục địa, chỏm tuyết). */
  plate(c: Clay, at: Vec3, dir: Vec3, rx: number, ry: number, color: number, turn = 0, height = 0.02, outline?: (a: number) => number): this {
    return this.wrap(c, at, dir, rx, ry, turn, (_u, under, ink) => under.copy(ink), (u) => height * (1 - u ** 6 * 1.5), color, outline);
  }

  private wrap(c: Clay, at: Vec3, dir: Vec3, rx: number, ry: number, turn: number, tint: (u: number, under: THREE.Color, ink: THREE.Color) => void, lift: (u: number) => number, color: number, outline?: (a: number) => number): this {
    const q = new THREE.Quaternion().setFromUnitVectors(Z, new THREE.Vector3(...dir).normalize().negate()).multiply(new THREE.Quaternion().setFromAxisAngle(Z, turn));
    const rings = 3;
    const seg = (this.detail < 1 ? 10 : 13) * (outline ? 3 : 1);
    const pos: number[] = [];
    const nor: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const ink = new THREE.Color(color);
    const under = new THREE.Color();
    const v = new THREE.Vector3();
    for (let i = 0; i <= rings; i++)
      for (let j = 0; j < (i ? seg : 1); j++) {
        const u = Math.sin(((i / rings) * Math.PI) / 2);
        const a = (j / seg) * TAU;
        const r = u * (outline?.(a) ?? 1);
        v.set(Math.cos(a) * r * rx, Math.sin(a) * r * ry, 0).applyQuaternion(q);
        const h = c.hit([at[0] + v.x, at[1] + v.y, at[2] + v.z], dir);
        c.colorAt(h.point, h.normal, under);
        tint(u, under, ink);
        h.point.addScaledVector(h.normal, lift(u)).toArray(pos, pos.length);
        h.normal.toArray(nor, nor.length);
        under.toArray(col, col.length);
      }
    for (let j = 0; j < seg; j++) idx.push(0, 1 + j, 1 + ((j + 1) % seg));
    for (let i = 1; i < rings; i++)
      for (let j = 0; j < seg; j++) {
        const a = 1 + (i - 1) * seg + j;
        const b = 1 + (i - 1) * seg + ((j + 1) % seg);
        idx.push(a, a + seg, b, b, a + seg, b + seg);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    this.push(g, FINISH.clay);
    return this;
  }

  /** Khoanh đất quấn quanh thân tại toạ độ `at` trên trục x hoặc z: sọc cá, sọc ong. Mép chìm vào thân nên thẳng và sạch. */
  band(c: Clay, axis: "x" | "z", center: Vec3, at: number, half: number, color: number, finish: FinishName = "paint"): this {
    const around = this.detail < 1 ? 18 : 28;
    const across = 3;
    const pos: number[] = [];
    const nor: number[] = [];
    const idx: number[] = [];
    const far = 3;
    for (let i = 0; i <= across; i++) {
      const u = Math.sin((i / across - 0.5) * Math.PI);
      for (let j = 0; j < around; j++) {
        const a = (j / around) * TAU;
        const [s, k] = [Math.sin(a), Math.cos(a)];
        const w = at + u * half;
        const from: Vec3 = axis === "x" ? [w, center[1] + k * far, center[2] + s * far] : [center[0] + s * far, center[1] + k * far, w];
        const h = c.hit(from, axis === "x" ? [0, -k, -s] : [-s, -k, 0]);
        h.point.addScaledVector(h.normal, 0.02 - 0.034 * u ** 4).toArray(pos, pos.length);
        h.normal.toArray(nor, nor.length);
      }
    }
    for (let i = 0; i < across; i++)
      for (let j = 0; j < around; j++) {
        const p = i * around + j;
        const q = i * around + ((j + 1) % around);
        if (axis === "z") idx.push(p, p + around, q, q, p + around, q + around);
        else idx.push(p, q, p + around, q, q + around, p + around);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return this.add(g, color, { finish });
  }

  /** Sợi đất lăn dán theo mặt cong: miệng cười, vân, sọc. points là toạ độ trên mặt phẳng nhìn từ `dir`. */
  line(c: Clay, points: readonly Vec3[], dir: Vec3, r: number, color: number, finish: FinishName = "clay"): this {
    const on = points.map((p) => c.hit(p, dir).point);
    const curve = new THREE.CatmullRomCurve3(on);
    this.add(new THREE.TubeGeometry(curve, Math.max(6, points.length * 2), r, this.detail < 1 ? 4 : 5), color, { finish });
    for (const e of [on[0]!, on[on.length - 1]!]) this.add(orb(r, 6, 4), color, { p: [e.x, e.y, e.z], finish });
    return this;
  }

  /** Gương mặt chung của cả bộ đồ chơi: cùng kiểu mắt với Annie. */
  face(c: Clay, o: FaceOptions): this {
    const [x, y, z] = o.at;
    const r = o.eye ?? 0.08;
    const dir: Vec3 = [0, 0, -1];
    for (const s of [-1, 1]) this.eye(c.hit([x + s * o.gap, y, z], dir), r, o.ink ? { ink: o.ink } : {});
    const my = o.smileY ?? y - r * 2.2;
    if (o.smile) {
      const w = o.smile;
      this.line(c, [-1, -0.5, 0, 0.5, 1].map((u) => [x + u * w, my + u * u * w * 0.5, z] as const), dir, r * 0.2, INK);
    }
    if (o.cheeks) for (const s of [-1, 1]) this.patch(c, [x + s * (o.cheekGap ?? o.gap + r * 1.5), o.cheekY ?? my + r * 0.2, z], dir, o.cheeks, o.cheeks * 0.72, o.blush ?? 0xf08a78, 1);
    return this;
  }

  /** Đế gỗ tròn nhỏ có chốt đứng, cho vật không tự đứng được. */
  foot(y: number, R = 0.42, r = 0.05, x = 0): this {
    this.add(new THREE.LatheGeometry([[0.001, 0], [R * 0.94, 0], [R, 0.03], [R, 0.09], [R * 0.95, 0.125], [R * 0.86, 0.14], [0.001, 0.14]].map(([a, b]) => new THREE.Vector2(a, b)), 36), 0xc98f55, { finish: "wood", p: [x, 0, 0] });
    this.add(new THREE.CylinderGeometry(r, r, y, 14), 0xe0b27a, { finish: "wood", p: [x, y / 2 + 0.05, 0] });
    this.add(donut(r * 1.25, r * 0.5, 16, 8), 0xb97f49, { finish: "wood", p: [x, 0.15, 0], r: [Math.PI / 2, 0, 0] });
    return this;
  }

  /** Gộp, tô khe, đặt đáy lên y = 0, tâm về trục đứng và co cho cạnh dài nhất = size. */
  build(size: number, yaw = 0): THREE.BufferGeometry {
    this.bake();
    const g = mergeGeometries(this.parts, false);
    if (!g) throw new Error("Không gộp được đồ vật");
    this.parts.forEach((p) => p.dispose());
    const pos = g.attributes.position as THREE.BufferAttribute;
    const nor = g.attributes.normal as THREE.BufferAttribute;
    const col = g.attributes.color as THREE.BufferAttribute;
    g.computeBoundingBox();
    const y0 = g.boundingBox!.min.y;
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const steps = [0.35, 1].map((s) => s * this.aoReach);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      n.fromBufferAttribute(nor, i);
      let dark = 0;
      for (const h of steps) {
        let open = h;
        for (const { clay } of this.clays) open = Math.min(open, Math.max(-h * 0.3, clay.distance(p.x + n.x * h, p.y + n.y * h, p.z + n.z * h)));
        dark += (1 - open / h) * 0.42;
      }
      // Mặt úp xuống gần bàn thì tối hơn.
      dark += 0.34 * Math.max(0, -n.y) * (1 - smooth(0, this.aoReach * 2.4, p.y - y0));
      const d = Math.min(0.72, dark);
      col.setXYZ(i, col.getX(i) * (1 - d * 0.72), col.getY(i) * (1 - d * 0.92), col.getZ(i) * (1 - d * 0.95));
    }
    if (yaw) g.rotateY(yaw);
    return settle(g, size);
  }
}

export function settle(g: THREE.BufferGeometry, size: number): THREE.BufferGeometry {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  const s = size / Math.max(b.max.x - b.min.x, b.max.y - b.min.y);
  g.scale(s, s, s);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
