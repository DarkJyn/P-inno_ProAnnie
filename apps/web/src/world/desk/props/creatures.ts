/** Con vật nặn tay. Toạ độ cục bộ tuỳ con; Toy.build đặt lại đáy, tâm và cỡ. Mặt hướng +z. */
import * as THREE from "three";
import { Clay, type Vec3 } from "./clay";
import { Toy } from "./toy";
import { dome, TAU, blade, donut, globe, orb, rope, smooth } from "./shapes";
import type { Sculptor } from "./types";

const FRONT: Vec3 = [0, 0, -1];
const col = (h: number) => new THREE.Color(h);
const CREAM = 0xfdf0d8;

interface SitterOptions {
  fur: number;
  /** Bụng, mõm. */
  pale: number;
  paws?: number;
  head?: Vec3;
  body?: Vec3;
  muzzle?: { r: Vec3; y: number; z: number; color?: number };
  eye?: { gap: number; y: number; r?: number };
  nose?: { r: Vec3; y: number; color: number };
  cheeks?: boolean;
  smile?: number;
  paint?: (c: Clay) => void;
  extra: (c: Clay) => void;
}

const HEAD_Y = 1.36;

/** Thú ngồi, đầu to: khung chung cho mèo, chó, thỏ, cáo... để cả đàn trông cùng một bộ. */
function sitter(t: Toy, o: SitterOptions): Clay {
  const head = o.head ?? [0.62, 0.53, 0.52];
  const body = o.body ?? [0.45, 0.52, 0.41];
  const paw = o.paws ?? o.fur;
  const c = new Clay(o.fur, 0.14)
    .ball([0, 0.52, 0], body)
    .ball([0, 0.3, 0.02], [body[0] * 1.08, 0.31, body[2] * 1.05], { k: 0.2 })
    .ball([0, HEAD_Y, 0.08], head, { k: 0.1 })
    .ball([0.33, 0.13, 0.33], [0.17, 0.13, 0.25], { mirror: true, k: 0.07, color: paw })
    .limb([0.2, 0.62, 0.27], [0.15, 0.13, 0.42], 0.13, 0.115, { mirror: true, k: 0.07 })
    .ball([0.15, 0.1, 0.46], [0.125, 0.1, 0.14], { mirror: true, k: 0.05, color: paw });
  const m = o.muzzle;
  if (m) c.ball([0, m.y, m.z], m.r, { color: m.color ?? o.pale, k: 0.1 });
  o.extra(c);
  o.paint?.(c);
  t.clay(c, 0.072);
  t.patch(c, [0, 0.62, 2], FRONT, 0.24, 0.3, o.pale, 0.45);
  const e = o.eye ?? { gap: 0.25, y: 1.4 };
  t.face(c, { at: [0, e.y, 3], gap: e.gap, eye: e.r ?? 0.078, cheeks: o.cheeks === false ? 0 : 0.12, cheekY: e.y - 0.15, cheekGap: e.gap + 0.15 });
  if (o.nose) {
    const h = c.hit([0, o.nose.y, 3], FRONT);
    t.add(orb(1, 14, 10), o.nose.color, { p: [0, h.point.y, h.point.z], s: o.nose.r, finish: "gloss" });
    const w = o.smile ?? 0.1;
    const y = o.nose.y - o.nose.r[1] * 0.8;
    for (const s of [-1, 1]) t.line(c, [[0, y, 3], [s * w * 0.18, y - w * 0.6, 3], [s * w * 0.62, y - w * 0.82, 3], [s * w * 1.1, y - w * 0.5, 3]], FRONT, 0.016, 0x4a2a26);
  }
  return c;
}

/** Tai nhọn hàn liền đầu, lòng tai tô màu khác. */
function pointedEar(c: Clay, x: number, y: number, h: number, w: number, tilt: number, color?: number) {
  c.limb([x, y, 0.02], [x + tilt, y + h, 0], w, w * 0.3, { mirror: true, k: 0.12, ...(color === undefined ? {} : { color }) });
}
const innerEar = (t: Toy, c: Clay, x: number, y: number, rx: number, ry: number, turn: number, color: number) => {
  for (const s of [-1, 1]) {
    if (rx < 0.12) t.plate(c, [s * x, y, 2], FRONT, rx, ry, color, -s * turn, 0.024);
    else t.patch(c, [s * x, y, 2], FRONT, rx, ry, color, 0.5, -s * turn);
  }
};

const cat: Sculptor = (t) => {
  const FUR = 0xee9443;
  const c = sitter(t, {
    fur: FUR,
    pale: CREAM,
    paws: CREAM,
    muzzle: { r: [0.23, 0.15, 0.14], y: 1.2, z: 0.5 },
    eye: { gap: 0.27, y: 1.4, r: 0.088 },
    nose: { r: [0.05, 0.036, 0.035], y: 1.265, color: 0xe06a62 },
    extra: (k) => {
      pointedEar(k, 0.36, 1.68, 0.36, 0.19, 0.08);
      k.rope([[0.3, 0.2, -0.3], [0.66, 0.2, -0.22], [0.78, 0.46, -0.1], [0.7, 0.76, -0.08]], [0.11, 0.1, 0.1, 0.09], { k: 0.1 });
    },
    paint: (k) =>
      k.paint((p, _n, base) => {
        const dark = col(0xcf6f28);
        const tail = p.x > 0.5 && p.y < 1 ? 0.5 + 0.5 * Math.sin(p.y * 22) : 0;
        base.lerp(dark, 0.55 * smooth(0.55, 0.95, tail));
      }),
  });
  innerEar(t, c, 0.4, 1.82, 0.085, 0.15, 0.2, 0xf6b3a2);
  for (const x of [-0.13, 0, 0.13]) t.plate(c, [x, 1.75 - Math.abs(x) * 0.25, 2], FRONT, 0.034, x ? 0.085 : 0.12, 0xc9671f, 0, 0.014);
  for (const s of [-1, 1]) for (const [y, r] of [[1.24, 0.07], [1.16, -0.12]] as const) t.add(rope([[0, 0, 0], [0.16, 0.015, -0.03], [0.34, 0, -0.12]], 0.0095, 8, 5), 0x7a4326, { p: [s * 0.24, y, 0.56], r: [0, s < 0 ? Math.PI : 0, s < 0 ? -r : r], s: [1, 1, s < 0 ? -1 : 1] });
  // Vòng cổ nhỏ có chuông: chi tiết "được yêu".
  t.add(orb(0.075, 14, 10), 0xf0b23c, { p: [0, 0.84, 0.44], finish: "brass" });
};

const dog: Sculptor = (t) => {
  const FUR = 0xd9a066;
  const c = sitter(t, {
    fur: FUR,
    pale: CREAM,
    paws: CREAM,
    muzzle: { r: [0.26, 0.19, 0.24], y: 1.19, z: 0.5 },
    eye: { gap: 0.25, y: 1.44, r: 0.082 },
    nose: { r: [0.085, 0.062, 0.055], y: 1.3, color: 0x33211f },
    smile: 0.13,
    extra: (k) => {
      k.limb([0.52, 1.68, 0.02], [0.68, 1.12, 0.14], 0.15, 0.19, { mirror: true, k: 0.06, color: 0x8a5230 });
      k.rope([[0, 0.3, -0.36], [0.1, 0.52, -0.6], [0.14, 0.78, -0.58]], [0.12, 0.09, 0.07], { k: 0.12 });
    },
    paint: (k) =>
      k.paint((p, _n, base) => {
        const spot = 1 - smooth(0.17, 0.25, Math.hypot(p.x + 0.27, (p.y - 1.46) * 0.85, 0));
        if (p.z > 0.2 && p.y > 1.1) base.lerp(col(0x8a5230), spot);
      }),
  });
  t.add(donut(0.35, 0.05, 30, 8), 0xe8604a, { p: [0, 0.915, 0.05], r: [Math.PI / 2 - 0.1, 0, 0], finish: "paint" });
  t.add(orb(0.075, 14, 10), 0xf0b23c, { p: [0, 0.84, 0.42], finish: "brass" });
  void c;
};

const fox: Sculptor = (t) => {
  const FUR = 0xe0703a;
  const c = sitter(t, {
    fur: FUR,
    pale: CREAM,
    paws: 0x4a2c26,
    head: [0.6, 0.48, 0.48],
    muzzle: { r: [0.15, 0.12, 0.26], y: 1.2, z: 0.5 },
    eye: { gap: 0.25, y: 1.4, r: 0.076 },
    nose: { r: [0.055, 0.045, 0.045], y: 1.24, color: 0x33211f },
    smile: 0.07,
    extra: (k) => {
      pointedEar(k, 0.36, 1.62, 0.48, 0.2, 0.1);
      k.rope([[0.25, 0.18, -0.3], [0.7, 0.26, -0.26], [0.92, 0.66, -0.12], [0.84, 1.08, -0.06]], [0.12, 0.21, 0.24, 0.07], { k: 0.12 });
    },
    paint: (k) =>
      k.paint((p, _n, base) => {
        if (p.x > 0.55 && p.y < 1.25) base.lerp(col(CREAM), smooth(0.82, 0.92, p.y));
        // Má trắng hình trái tim.
        const cheek = 1 - smooth(-0.05, 0.05, p.y - 1.17 - 0.42 * Math.max(0, Math.abs(p.x) - 0.12));
        if (p.y > 0.98 && p.z > 0.1 && Math.abs(p.x) < 0.58) base.lerp(col(CREAM), cheek);
        if (p.y > 1.6) base.lerp(col(0x4a2c26), smooth(1.93, 2.03, p.y));
      }),
  });
  innerEar(t, c, 0.41, 1.78, 0.08, 0.16, 0.22, 0xf6d9bd);
};

const rabbit: Sculptor = (t) => {
  const FUR = 0xf3e6d6;
  const c = sitter(t, {
    fur: FUR,
    pale: 0xfffaf0,
    head: [0.56, 0.5, 0.48],
    muzzle: { r: [0.19, 0.13, 0.12], y: 1.2, z: 0.48, color: 0xfffaf0 },
    eye: { gap: 0.25, y: 1.4, r: 0.082 },
    nose: { r: [0.048, 0.034, 0.034], y: 1.265, color: 0xe58a86 },
    extra: (k) => {
      k.ball([0.21, 2.2, -0.02], [0.135, 0.47, 0.1], { mirror: true, k: 0.13, rot: [-0.05, 0, -0.14] });
      k.ball([0, 0.26, -0.46], 0.17, { k: 0.05, color: 0xfffaf0 });
    },
  });
  innerEar(t, c, 0.215, 2.2, 0.065, 0.33, 0.14, 0xf2a99e);
  for (const s of [-1, 1]) t.add(new THREE.BoxGeometry(0.05, 0.075, 0.02), 0xffffff, { p: [s * 0.027, 1.085, 0.6], finish: "gloss" });
};

const mouse: Sculptor = (t) => {
  const c = sitter(t, {
    fur: 0xa9a3a6,
    pale: 0xf6ead8,
    head: [0.54, 0.48, 0.48],
    muzzle: { r: [0.15, 0.12, 0.22], y: 1.22, z: 0.48 },
    eye: { gap: 0.22, y: 1.4, r: 0.076 },
    nose: { r: [0.055, 0.046, 0.046], y: 1.255, color: 0xe57f86 },
    smile: 0.06,
    extra: (k) => {
      k.pad([0.48, 1.84, -0.02], [0.31, 0.31], 0.08, { mirror: true, k: 0.07, rot: [0, 0.2, 0] });
      k.rope([[0.2, 0.12, -0.34], [0.66, 0.1, -0.3], [0.86, 0.26, -0.08], [1.0, 0.56, -0.02]], [0.07, 0.055, 0.045, 0.035], { k: 0.1, color: 0xe3a59c });
    },
  });
  innerEar(t, c, 0.49, 1.84, 0.2, 0.2, 0, 0xf0b2ac);
};

const pig: Sculptor = (t) => {
  const PINK = 0xf2a79d;
  const c = sitter(t, {
    fur: PINK,
    pale: 0xf8c4b8,
    paws: 0xd9807c,
    head: [0.64, 0.55, 0.52],
    body: [0.52, 0.54, 0.45],
    eye: { gap: 0.29, y: 1.47, r: 0.072 },
    extra: (k) => {
      k.limb([0.36, 1.7, 0.08], [0.52, 1.86, 0.22], 0.17, 0.05, { mirror: true, k: 0.1, color: 0xe58d88 });
      k.ball([0, 1.27, 0.58], [0.23, 0.175, 0.15], { k: 0.05, color: 0xe88f88 });
      k.rope([[0, 0.5, -0.4], [0.12, 0.6, -0.54], [0.02, 0.72, -0.56], [-0.06, 0.6, -0.6]], [0.06, 0.05, 0.045, 0.03], { k: 0.06 });
    },
  });
  for (const s of [-1, 1]) t.patch(c, [s * 0.085, 1.28, 2], FRONT, 0.045, 0.07, 0x9c4a4c, 0.35);
  t.line(c, [[-0.12, 1.02, 3], [0, 0.985, 3], [0.12, 1.02, 3]], FRONT, 0.016, 0x7a3438);
};

const cow: Sculptor = (t) => {
  const c = sitter(t, {
    fur: 0xfbf1e2,
    pale: 0xfffaf0,
    paws: 0x5a3a30,
    head: [0.56, 0.52, 0.48],
    body: [0.5, 0.53, 0.44],
    eye: { gap: 0.27, y: 1.5, r: 0.08 },
    cheeks: false,
    extra: (k) => {
      k.ball([0, 1.2, 0.44], [0.33, 0.21, 0.22], { k: 0.07, color: 0xf0b0a0 });
      k.ball([0.62, 1.6, 0], [0.22, 0.12, 0.09], { mirror: true, k: 0.06, rot: [0, 0, -0.25] });
      k.limb([0.28, 1.78, 0.02], [0.4, 2.04, 0], 0.095, 0.045, { mirror: true, k: 0.05, color: 0xe9c08a });
      k.rope([[0, 0.5, -0.4], [0.32, 0.4, -0.5], [0.52, 0.2, -0.4]], [0.05, 0.045, 0.07], { k: 0.06 });
    },
  });
  const blot = (i: number) => (a: number) => 1 + 0.12 * Math.sin(a * 2 + i) + 0.09 * Math.sin(a * 3 + i * 2);
  t.plate(c, [-0.27, 1.53, 3], FRONT, 0.2, 0.22, 0x6b4334, 0.2, 0.014, blot(1));
  t.plate(c, [1.2, 0.62, 0.5], [-1, 0, -0.35], 0.24, 0.28, 0x6b4334, 0, 0.014, blot(2));
  t.plate(c, [-1.2, 0.5, 0.1], [1, 0, -0.1], 0.22, 0.24, 0x6b4334, 0, 0.014, blot(4));
  t.plate(c, [0.25, 1.5, -3], [0, 0, 1], 0.24, 0.22, 0x6b4334, 0, 0.014, blot(3));
  for (const s of [-1, 1]) t.patch(c, [s * 0.13, 1.25, 2], FRONT, 0.042, 0.055, 0x8d4c44, 0.35);
  t.line(c, [[-0.13, 1.1, 3], [0, 1.065, 3], [0.13, 1.1, 3]], FRONT, 0.016, 0x6d3730);
};

const TIGER_TAIL: readonly Vec3[] = [[0.3, 0.2, -0.3], [0.68, 0.18, -0.2], [0.82, 0.46, -0.1], [0.74, 0.8, -0.08]];

const tiger: Sculptor = (t) => {
  const tail = new THREE.CatmullRomCurve3(TIGER_TAIL.map((p) => new THREE.Vector3(...p)));
  const c = sitter(t, {
    fur: 0xeea03c,
    pale: CREAM,
    paws: CREAM,
    muzzle: { r: [0.26, 0.17, 0.17], y: 1.18, z: 0.48 },
    eye: { gap: 0.27, y: 1.42, r: 0.08 },
    nose: { r: [0.07, 0.048, 0.045], y: 1.27, color: 0xcf5d58 },
    smile: 0.12,
    extra: (k) => {
      k.pad([0.46, 1.78, 0], [0.19, 0.19], 0.08, { mirror: true, k: 0.08 });
      k.rope(TIGER_TAIL, [0.11, 0.1, 0.1, 0.1], { k: 0.1 });
    },
  });
  // Vằn đuôi là vòng đất quấn quanh, vằn hông là dải dán.
  for (const u of [0.42, 0.62, 0.82]) {
    const at = tail.getPoint(u);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tail.getTangent(u)));
    t.add(donut(0.079, 0.034, 18, 8), 0x4a2c26, { p: [at.x, at.y, at.z], r: [e.x, e.y, e.z] });
  }
  for (const s of [-1, 1]) for (const [y, w] of [[0.76, 0.13], [0.58, 0.16], [0.4, 0.13]] as const) t.plate(c, [s * 0.56, y, 0.02], [-s, 0, 0], w, 0.032, 0x4a2c26, 0, 0.016);
  innerEar(t, c, 0.47, 1.78, 0.09, 0.09, 0, 0xf6d3b0);
  for (const [x, y, w, h] of [[0, 1.74, 0.045, 0.13], [0.15, 1.72, 0.04, 0.1], [-0.15, 1.72, 0.04, 0.1]] as const) t.plate(c, [x, y, 2], FRONT, w * 0.85, h * 0.85, 0x4a2c26, 0, 0.014);
  for (const s of [-1, 1]) for (const y of [1.3, 1.16]) t.plate(c, [s * 0.47, y, 2], FRONT, 0.08, 0.026, 0x4a2c26, s * 0.25, 0.014);
};

const monkey: Sculptor = (t) => {
  const FACE = 0xf0c79a;
  const c = sitter(t, {
    fur: 0x8a5535,
    pale: FACE,
    paws: FACE,
    head: [0.56, 0.52, 0.48],
    muzzle: { r: [0.27, 0.19, 0.17], y: 1.17, z: 0.46, color: FACE },
    eye: { gap: 0.18, y: 1.42, r: 0.076 },
    cheeks: false,
    extra: (k) => {
      k.pad([0.6, 1.38, 0], [0.2, 0.21], 0.08, { mirror: true, k: 0.06 });
      k.ball([0.18, 1.42, 0.42], [0.2, 0.21, 0.13], { mirror: true, k: 0.06, color: FACE });
      k.rope([[0.25, 0.2, -0.3], [0.72, 0.16, -0.24], [0.94, 0.5, -0.14], [0.72, 0.74, -0.1], [0.62, 0.54, -0.08]], [0.08, 0.075, 0.07, 0.065, 0.06], { k: 0.08 });
    },
  });
  innerEar(t, c, 0.63, 1.38, 0.1, 0.11, 0, FACE);
  for (const s of [-1, 1]) t.patch(c, [s * 0.045, 1.25, 2], FRONT, 0.022, 0.018, 0x5a3222, 0.4);
  t.line(c, [[-0.15, 1.12, 3], [0, 1.06, 3], [0.15, 1.12, 3]], FRONT, 0.018, 0x5a2a22);
};

const elephant: Sculptor = (t) => {
  const GREY = 0x93a9b8;
  const c = new Clay(GREY, 0.16)
    .ball([0, 0.86, -0.32], [0.66, 0.62, 0.78])
    .limb([0.36, 0.7, 0.16], [0.36, 0.14, 0.18], 0.23, 0.215, { mirror: true, k: 0.12 })
    .limb([0.36, 0.7, -0.72], [0.36, 0.14, -0.72], 0.23, 0.215, { mirror: true, k: 0.12 })
    .ball([0, 1.36, 0.42], [0.58, 0.55, 0.5], { k: 0.16 })
    .pad([0.74, 1.36, 0.2], [0.42, 0.52], 0.085, { mirror: true, k: 0.09, rot: [0, -0.42, -0.12] })
    .rope([[0, 1.24, 0.84], [0, 0.92, 1.1], [0.02, 0.6, 1.14], [0.08, 0.42, 1.3], [0.14, 0.5, 1.46]], [0.21, 0.165, 0.125, 0.105, 0.1], { k: 0.14 })
    .rope([[0, 0.9, -1.05], [0.05, 0.7, -1.2], [0.08, 0.5, -1.2]], [0.05, 0.04, 0.07], { k: 0.06 })
    .flatten(0, 0.05);
  t.clay(c, 0.092);
  innerEar(t, c, 0.78, 1.36, 0.25, 0.33, -0.1, 0xe3a9a4);
  t.face(c, { at: [0, 1.46, 3], gap: 0.27, eye: 0.082, cheeks: 0.12, cheekY: 1.27, cheekGap: 0.38 });
  for (const s of [-1, 1]) for (const z of [0.18, -0.72]) for (const a of [-0.55, 0, 0.55]) t.add(orb(1, 10, 6), 0xf6ead8, { p: [s * 0.36 + Math.sin(a) * 0.205, 0.065, z + Math.cos(a) * 0.205], s: [0.05, 0.06, 0.03], r: [0, a, 0] });
};

const frog: Sculptor = (t) => {
  const G = 0x7fae4c;
  const c = new Clay(G, 0.16)
    .ball([0, 0.5, 0], [0.74, 0.46, 0.6])
    .ball([0.36, 0.95, 0.2], [0.24, 0.24, 0.23], { mirror: true, k: 0.14 })
    .ball([0.66, 0.26, -0.02], [0.27, 0.26, 0.44], { mirror: true, k: 0.08, rot: [0, 0.3, 0] })
    .limb([0.4, 0.4, 0.44], [0.42, 0.1, 0.62], 0.12, 0.09, { mirror: true, k: 0.08 })
    .ball([0.42, 0.055, 0.7], [0.17, 0.055, 0.14], { mirror: true, k: 0.05 })
    .ball([0.76, 0.055, 0.42], [0.2, 0.055, 0.16], { mirror: true, k: 0.05, rot: [0, 0.4, 0] })
    .paint((p, n, base) => {
      base.lerp(col(0xf3ecc0), smooth(0.05, 0.45, p.z) * (1 - smooth(0.36, 0.48, p.y)) * (1 - smooth(0.3, 0.46, Math.abs(p.x))));
      base.lerp(col(0x5c8c3c), 0.6 * smooth(0.4, 1, n.y) * (1 - smooth(0, 0.6, p.z)));
    });
  t.clay(c, 0.075, "paint");
  for (const s of [-1, 1]) t.eye(c.hit([s * 0.37, 0.98, 3], FRONT), 0.115, { white: 1.5, tall: 1.1 });
  t.line(c, [[-0.42, 0.62, 3], [-0.24, 0.53, 3], [0, 0.5, 3], [0.24, 0.53, 3], [0.42, 0.62, 3]], FRONT, 0.02, 0x37542a);
  for (const s of [-1, 1]) t.patch(c, [s * 0.52, 0.62, 3], FRONT, 0.12, 0.085, 0xf08a78, 1);
};

const tadpole: Sculptor = (t) => {
  const G = 0x5f7f4a;
  const c = new Clay(G, 0.14)
    .ball([0, 0.42, 0.3], [0.5, 0.42, 0.46])
    .rope([[0, 0.38, -0.1], [0.12, 0.3, -0.5], [0.5, 0.24, -0.78], [0.94, 0.3, -0.74], [1.24, 0.46, -0.52]], [0.26, 0.16, 0.11, 0.085, 0.03], { k: 0.16 }, 12)
    .paint((p, _n, base) => {
      base.lerp(col(0xc4cf8c), (1 - smooth(0.14, 0.34, p.y)) * smooth(0, 0.3, p.z));
    });
  for (const [a, b] of [[[0.3, 0.34, -0.66], 0.2], [[0.62, 0.36, -0.8], 0.24], [[0.94, 0.4, -0.72], 0.22]] as const) c.pad(a as Vec3, [0.2, b], 0.05, { k: 0.1, color: 0x86a660, rot: [0, 0.1, 0] });
  t.clay(c, 0.062, "paint");
  for (const s of [-1, 1]) t.eye(c.hit([s * 0.21, 0.53, 3], FRONT), 0.09, { white: 1.45, tall: 1.1 });
  t.line(c, [[-0.13, 0.33, 3], [0, 0.29, 3], [0.13, 0.33, 3]], FRONT, 0.017, 0x2c3b22);
  for (const s of [-1, 1]) t.patch(c, [s * 0.31, 0.37, 3], FRONT, 0.075, 0.055, 0xf08a78, 1);
};

const fish: Sculptor = (t) => {
  const c = new Clay(0xef8038, 0.1)
    .ball([0, 0.62, 0], [0.72, 0.5, 0.34])
    .ball([-0.4, 0.6, 0], [0.4, 0.38, 0.3], { k: 0.2 })
    .limb([0.6, 0.62, 0], [0.8, 0.62, 0], 0.17, 0.1, { k: 0.16 })
    .paint((p, _n, base) => {
      base.lerp(col(0xfbd0a0), (1 - smooth(0.2, 0.42, p.y)) * 0.7);
    });
  t.clay(c, 0.07, "paint");
  // Hai khoanh trắng là lớp đất đắp thật nên mép thẳng và sạch.
  for (const [x, w] of [[-0.12, 0.1], [0.4, 0.075]] as const) t.band(c, "x", [0, 0.62, 0], x, w, 0xfff3df);
  const FIN = 0xf3b23f;
  const fin = (o: Parameters<typeof blade>[0]) => blade({ thick: 0.035, cup: 0, nu: 5, nv: 14, tip: 0.7, ...o });
  t.add(fin({ length: 0.62, width: 0.24, belly: 0.62 }), FIN, { p: [0.76, 0.66, 0], r: [0, 0, -0.95], finish: "paint" });
  t.add(fin({ length: 0.56, width: 0.22, belly: 0.62 }), FIN, { p: [0.76, 0.58, 0], r: [0, 0, -2.15], finish: "paint" });
  t.add(fin({ length: 0.46, width: 0.34, belly: 0.45 }), FIN, { p: [0.02, 1.0, 0], r: [0, 0, -0.35], finish: "paint" });
  for (const s of [-1, 1]) t.add(fin({ length: 0.36, width: 0.13, belly: 0.6 }), FIN, { p: [-0.02, 0.56, s * 0.34], r: [s * 0.5, 0, -2.0], finish: "paint" });
  for (const s of [-1, 1]) {
    const h = c.hit([-0.42, 0.72, s * 3], [0, 0, -s]);
    t.add(orb(1, 16, 8), 0xfff8ea, { p: [h.point.x, h.point.y, h.point.z - s * 0.03], s: [0.125, 0.13, 0.075], finish: "gloss" });
    t.add(orb(1, 16, 8), 0x2b1b1a, { p: [h.point.x - 0.02, h.point.y, h.point.z + s * 0.015], s: [0.082, 0.092, 0.05], finish: "eye" });
    t.add(orb(1, 10, 5), 0xffffff, { p: [h.point.x - 0.045, h.point.y + 0.04, h.point.z + s * 0.055], s: [0.026, 0.028, 0.014], finish: "glint" });
    t.line(c, [[-0.7, 0.55, s * 3], [-0.62, 0.5, s * 3], [-0.52, 0.51, s * 3]], [0, 0, -s], 0.014, 0x7a3218);
    t.patch(c, [-0.36, 0.52, s * 3], [0, 0, -s], 0.07, 0.05, 0xe8604a, 1);
  }
};

const whale: Sculptor = (t) => {
  const c = new Clay(0x5c86b4, 0.2)
    .ball([-0.1, 0.55, 0], [0.86, 0.56, 0.6])
    .rope([[0.4, 0.5, 0], [0.86, 0.56, 0], [1.14, 0.92, 0]], [0.38, 0.17, 0.08], { k: 0.2 })
    .limb([1.13, 0.95, 0], [1.3, 1.16, 0.36], 0.115, 0.075, { k: 0.1 })
    .limb([1.13, 0.95, 0], [1.3, 1.16, -0.36], 0.115, 0.075, { k: 0.1 })
    .flatten(0.02, 0.08)
    .paint((p, _n, base) => {
      base.lerp(col(0xf6ead8), (1 - smooth(0.32, 0.42, p.y - 0.06 * p.x)) * (1 - smooth(0.35, 0.7, p.x)) * (1 - smooth(0.62, 0.7, Math.abs(p.z))));
    });
  t.clay(c, 0.074, "paint");
  for (const s of [-1, 1]) t.add(blade({ length: 0.5, width: 0.17, thick: 0.05, bend: 0.2, cup: 0, belly: 0.55, tip: 0.6 }), 0x4a719c, { p: [-0.1, 0.34, s * 0.46], r: [s * 1.95, 0, -0.35], finish: "paint" });
  for (const s of [-1, 1]) {
    t.eye(c.hit([-0.52, 0.62, s * 3], [0, 0, -s]), 0.066);
    t.patch(c, [-0.42, 0.48, s * 3], [0, 0, -s], 0.09, 0.06, 0xf08a78, 1);
  }
  for (const s of [-1, 1]) t.add(rope([[0, 0, 0], [s * 0.04, 0.2, 0], [s * 0.2, 0.32, 0], [s * 0.3, 0.2, 0]], 0.035, 10, 8), 0xa9d8e4, { p: [-0.2, 1.06, 0], finish: "water" });
};

const duck: Sculptor = (t) => {
  const Y = 0xf3bd3f;
  const c = new Clay(Y, 0.16)
    .ball([0.06, 0.45, 0], [0.64, 0.44, 0.48])
    .limb([0.48, 0.52, 0], [0.78, 0.8, 0], 0.24, 0.06, { k: 0.16 })
    .ball([-0.34, 1.06, 0], [0.37, 0.36, 0.35], { k: 0.16 })
    .ball([0.12, 0.54, 0.42], [0.32, 0.2, 0.1], { k: 0.05, rot: [0.12, 0, 0.22] })
    .ball([0.12, 0.54, -0.42], [0.32, 0.2, 0.1], { k: 0.05, rot: [-0.12, 0, 0.22] })
    .flatten(0.03, 0.08)
    .paint((p, _n, base) => {
      base.lerp(col(0xd9952a), 0.7 * (1 - smooth(0.0, 0.32, p.y)));
    });
  t.clay(c, 0.064, "paint");
  const BILL = 0xe8703a;
  t.add(orb(1, 18, 12), BILL, { p: [-0.72, 1.02, 0], s: [0.2, 0.055, 0.17], r: [0, 0, -0.12], finish: "paint" });
  t.add(orb(1, 18, 12), 0xd55f2e, { p: [-0.69, 0.965, 0], s: [0.15, 0.045, 0.13], r: [0, 0, 0.1], finish: "paint" });
  for (const s of [-1, 1]) {
    t.eye(c.hit([-0.45, 1.14, s * 3], [0, 0, -s]), 0.062);
    t.patch(c, [-0.36, 0.98, s * 3], [0, 0, -s], 0.075, 0.055, 0xe8604a, 1);
  }
};

const bird: Sculptor = (t) => {
  const B = 0x4f86c0;
  const c = new Clay(B, 0.14)
    .ball([0, 0.62, 0], [0.46, 0.44, 0.42])
    .ball([-0.12, 1.02, 0], [0.35, 0.33, 0.33], { k: 0.18 })
    .limb([0.36, 0.56, 0], [0.84, 0.5, 0], 0.18, 0.09, { k: 0.12 })
    .ball([0.08, 0.64, 0.38], [0.3, 0.2, 0.08], { k: 0.04, color: 0x33639c, rot: [0.1, 0, -0.25] })
    .ball([0.08, 0.64, -0.38], [0.3, 0.2, 0.08], { k: 0.04, color: 0x33639c, rot: [-0.1, 0, -0.25] })
    .paint((p, _n, base) => {
      const belly = 1 - smooth(0.36, 0.48, Math.hypot((p.x + 0.3) * 0.9, (p.y - 0.5) * 0.9, p.z * 0.75));
      base.lerp(col(0xf6b27a), belly);
    });
  t.clay(c, 0.06);
  t.add(new THREE.ConeGeometry(0.085, 0.24, 14), 0xf0b23c, { p: [-0.55, 1.0, 0], r: [0, 0, Math.PI / 2 + 0.05], finish: "paint" });
  for (const s of [-1, 1]) {
    t.eye(c.hit([-0.24, 1.1, s * 3], [0, 0, -s]), 0.058);
    t.patch(c, [-0.14, 0.97, s * 3], [0, 0, -s], 0.065, 0.045, 0xf08a78, 1);
    t.add(rope([[0, 0.26, 0], [0, 0.03, 0], [-0.13, 0.025, 0]], 0.026, 10, 6), 0xd98a34, { p: [0, 0, s * 0.14] });
    t.add(rope([[0.09, 0.025, 0], [0, 0.03, 0], [-0.1, 0.025, s * 0.08]], 0.024, 8, 6), 0xd98a34, { p: [0, 0, s * 0.14] });
  }
};

const chick: Sculptor = (t) => {
  const Y = 0xf6c945;
  const c = new Clay(Y, 0.16)
    .ball([0, 0.62, 0], [0.55, 0.52, 0.5])
    .ball([0, 0.9, 0.04], [0.47, 0.42, 0.42], { k: 0.24 })
    .ball([0.54, 0.6, 0.02], [0.1, 0.22, 0.19], { mirror: true, k: 0.07, rot: [0.2, 0, 0.42] })
    .limb([0, 1.28, 0.02], [0.05, 1.47, 0], 0.05, 0.025, { k: 0.07 })
    .limb([-0.05, 1.26, 0.02], [-0.09, 1.41, 0.02], 0.045, 0.022, { k: 0.06 });
  t.clay(c, 0.062);
  t.face(c, { at: [0, 0.98, 3], gap: 0.22, eye: 0.075, cheeks: 0.1, cheekY: 0.82, cheekGap: 0.33 });
  t.add(orb(1, 16, 10), 0xe8803a, { p: [0, 0.865, 0.47], s: [0.095, 0.05, 0.12], r: [0.1, 0, 0], finish: "paint" });
  t.add(orb(1, 14, 8), 0xcf6428, { p: [0, 0.825, 0.45], s: [0.07, 0.035, 0.09], finish: "paint" });
  for (const s of [-1, 1]) for (const a of [-0.5, 0, 0.5]) t.add(rope([[0, 0.17, 0], [Math.sin(a) * 0.05, 0.03, 0.08], [Math.sin(a) * 0.13, 0.025, 0.2]], 0.026, 8, 6), 0xe0803a, { p: [s * 0.2, 0, 0.06] });
};

const chicken: Sculptor = (t) => {
  const W = 0xfaf0e0;
  const c = new Clay(W, 0.18)
    .ball([0.04, 0.68, 0], [0.62, 0.48, 0.46])
    .limb([-0.32, 0.86, 0], [-0.46, 1.36, 0], 0.3, 0.245, { k: 0.2 })
    .limb([0.42, 0.8, 0], [0.82, 1.24, 0], 0.26, 0.07, { k: 0.16, color: 0xe9c9a2 })
    .limb([0.44, 0.74, 0], [0.94, 0.98, 0], 0.2, 0.06, { k: 0.12, color: 0xdcae7e })
    .ball([0.12, 0.74, 0.4], [0.34, 0.23, 0.1], { k: 0.05, color: 0xf0d9b8, rot: [0.1, 0, 0.2] })
    .ball([0.12, 0.74, -0.4], [0.34, 0.23, 0.1], { k: 0.05, color: 0xf0d9b8, rot: [-0.1, 0, 0.2] });
  t.clay(c, 0.068);
  const RED = 0xdf4a3a;
  const comb = new Clay(RED, 0.07).ball([-0.6, 1.62, 0], [0.09, 0.11, 0.055]).ball([-0.46, 1.68, 0], [0.095, 0.14, 0.06]).ball([-0.32, 1.62, 0], [0.09, 0.11, 0.055]).ball([-0.66, 1.16, 0], [0.06, 0.12, 0.05], { k: 0.02 });
  t.clay(comb, 0.05, "paint");
  t.add(new THREE.ConeGeometry(0.075, 0.24, 14), 0xf0a83c, { p: [-0.78, 1.36, 0], r: [0, 0, Math.PI / 2 + 0.08], finish: "paint" });
  for (const s of [-1, 1]) {
    t.eye(c.hit([-0.54, 1.44, s * 3], [0, 0, -s]), 0.052);
    t.patch(c, [-0.46, 1.3, s * 3], [0, 0, -s], 0.06, 0.045, 0xf08a78, 1);
    t.add(rope([[0, 0.34, 0], [0, 0.03, 0], [-0.16, 0.028, 0]], 0.032, 10, 7), 0xe59a3a, { p: [0, 0, s * 0.17] });
    for (const q of [-1, 1]) t.add(rope([[0, 0.03, 0], [-0.13, 0.028, q * 0.09]], 0.027, 6, 6), 0xe59a3a, { p: [0, 0, s * 0.17] });
  }
};

const egg: Sculptor = (t) => {
  const speck = [[0.5, 0.75, 0.6], [-0.4, 0.3, 0.8], [0.1, -0.2, 0.95], [-0.7, 0.5, 0.4], [0.75, -0.1, 0.5], [-0.2, 0.85, 0.4], [0.35, 0.3, 0.88], [-0.6, -0.25, 0.7]].map((v) => new THREE.Vector3(...(v as [number, number, number])).normalize());
  t.add(
    globe((d) => new THREE.Vector3(d.x * 0.74 * (1 - 0.13 * d.y), d.y * 0.98, d.z * 0.74 * (1 - 0.13 * d.y)), 36, 26),
    (p) => {
      const d = p.clone().divide(new THREE.Vector3(0.74, 0.98, 0.74)).normalize();
      const c = col(0xfbe8cc).lerp(col(0xf2cfa4), 1 - smooth(-1, 0.4, d.y));
      speck.forEach((s, i) => c.lerp(col(0xc48e62), 0.6 * (1 - smooth(0.05 + (i % 3) * 0.02, 0.11 + (i % 3) * 0.03, d.distanceTo(s)))));
      return c;
    },
    { finish: "paint" },
  );
};

const ant: Sculptor = (t) => {
  const A = 0xa8482f;
  const c = new Clay(A, 0.08)
    .ball([0, 0.58, 0.52], [0.36, 0.33, 0.32])
    .ball([0, 0.44, 0.02], [0.2, 0.19, 0.25], { k: 0.07 })
    .ball([0, 0.52, -0.52], [0.34, 0.33, 0.44], { k: 0.08 })
    .paint((p, n, base) => {
      base.lerp(col(0xd4714a), 0.5 * smooth(0.2, 1, n.y));
      base.lerp(col(0x7d3222), 0.5 * smooth(0.45, 0.9, Math.sin(p.z * 17)) * (1 - smooth(-0.3, -0.2, p.z)));
    });
  t.clay(c, 0.062, "paint");
  for (const s of [-1, 1]) {
    for (const [z, dz] of [[0.16, 0.34], [0, 0], [-0.14, -0.38]] as const) t.add(rope([[s * 0.12, 0.42, z], [s * 0.4, 0.58, z + dz * 0.5], [s * 0.58, 0.28, z + dz * 0.9], [s * 0.72, 0.03, z + dz * 1.1]], 0.036, 14, 7), 0x7d3222, { finish: "paint" });
    t.add(rope([[s * 0.13, 0.84, 0.58], [s * 0.22, 1.08, 0.66], [s * 0.36, 1.16, 0.76]], 0.026, 10, 6), 0x7d3222, { finish: "paint" });
    t.add(orb(0.055, 12, 8), 0xe08a5a, { p: [s * 0.37, 1.165, 0.77], finish: "paint" });
  }
  t.face(c, { at: [0, 0.64, 3], gap: 0.155, eye: 0.072, smile: 0.08, smileY: 0.46, cheeks: 0.07, cheekY: 0.5, cheekGap: 0.23 });
};

const bee: Sculptor = (t) => {
  const c = new Clay(0xf3b73c, 0.1)
    .ball([0, 0.52, 0], [0.46, 0.42, 0.58])
;
  t.clay(c, 0.07, "paint");
  for (const [z, w] of [[0.0, 0.075], [-0.27, 0.07], [-0.49, 0.05]] as const) t.band(c, "z", [0, 0.52, 0], z, w, 0x4a2c26);
  for (const s of [-1, 1]) {
    t.add(blade({ length: 0.66, width: 0.24, thick: 0.03, belly: 0.62, cup: 0.1, tip: 0.6 }), 0xdff0f0, { p: [s * 0.1, 0.84, -0.04], r: [-0.35, 0, -s * 0.72], finish: "gloss" });
    t.add(rope([[s * 0.1, 0.86, 0.36], [s * 0.15, 1.06, 0.46], [s * 0.24, 1.12, 0.52]], 0.02, 8, 6), 0x4a2c26);
    t.add(orb(0.045, 10, 8), 0x4a2c26, { p: [s * 0.25, 1.125, 0.53] });
    for (const z of [0.16, -0.16]) t.add(rope([[s * 0.2, 0.2, z], [s * 0.26, 0.03, z + 0.03]], 0.032, 5, 6), 0x4a2c26);
  }
  t.face(c, { at: [0, 0.58, 3], gap: 0.17, eye: 0.07, smile: 0.075, smileY: 0.42, cheeks: 0.075, cheekY: 0.45, cheekGap: 0.26 });
};

const butterfly: Sculptor = (t) => {
  const wing = (outer: boolean) =>
    blade({ length: outer ? 1.12 : 0.8, width: outer ? 0.42 : 0.35, thick: 0.045, belly: 0.62, cup: -0.08, tip: 0.6, nu: 8, nv: 16 });
  const tint = (outer: boolean) => (p: THREE.Vector3) => {
    const L = outer ? 1.12 : 0.8;
    const W = outer ? 0.42 : 0.35;
    const v = p.y / L;
    const edge = Math.max(Math.abs(p.x) / W, smooth(0.55, 1, v) * 1.05);
    return col(outer ? 0xf6b544 : 0xf08a50).lerp(col(outer ? 0xe2553f : 0xcf4650), smooth(0.3, 1, edge));
  };
  for (const s of [-1, 1]) {
    t.add(wing(true), tint(true), { p: [s * 0.05, 0.72, 0], r: [0, s * 0.32, -s * 0.82], finish: "paint" });
    t.add(wing(false), tint(false), { p: [s * 0.05, 0.62, -0.02], r: [0, s * 0.32, -s * 2.05], finish: "paint" });
    // Chấm cánh là nút gỗ dẹt dán lên mặt cánh.
    for (const [outer, v, r] of [[true, 0.7, 0.15], [true, 0.4, 0.075], [false, 0.66, 0.12]] as const) {
      const e = new THREE.Euler(0, s * 0.32, outer ? -s * 0.82 : -s * 2.05);
      const q = new THREE.Vector3(0, v * (outer ? 1.12 : 0.8), 0.052).applyEuler(e);
      t.add(dome(24, 3, 0.5), 0xfff0d2, { p: [q.x + s * 0.05, q.y + (outer ? 0.72 : 0.62), q.z - (outer ? 0 : 0.02)], r: [e.x, e.y, e.z], s: [r, r * 1.12, 0.03], finish: "paint" });
    }
    t.add(rope([[s * 0.05, 1.24, 0.06], [s * 0.12, 1.5, 0.1], [s * 0.27, 1.6, 0.1]], 0.017, 10, 6), 0x5a3a30);
    t.add(orb(0.042, 10, 8), 0x5a3a30, { p: [s * 0.28, 1.6, 0.1] });
  }
  const c = new Clay(0x7a4a34, 0.1).limb([0, 0.98, 0.02], [0, 0.12, 0.02], 0.12, 0.06).ball([0, 1.12, 0.05], [0.18, 0.18, 0.17], { k: 0.05 });
  t.clay(c, 0.048);
  t.face(c, { at: [0, 1.15, 3], gap: 0.075, eye: 0.036, smile: 0.035, smileY: 1.075, cheeks: 0.035, cheekY: 1.09, cheekGap: 0.115 });
};

const caterpillar: Sculptor = (t) => {
  const c = new Clay(0x8cb84e, 0.09);
  const hump: Vec3[] = [[0.92, 0.22, -0.14], [0.6, 0.29, -0.1], [0.26, 0.38, -0.02], [-0.1, 0.34, 0.04], [-0.42, 0.32, 0.08]];
  hump.forEach((p, i) => c.ball(p, [0.23 + (i ? 0.035 : 0), 0.24 + (i ? 0.035 : -0.02), 0.25], { color: i % 2 ? 0x9cc65a : 0x74a344, k: i ? 0.07 : 0 }));
  t.clay(c, 0.054);
  const h = new Clay(0xf0a23c, 0.1).ball([-0.78, 0.55, 0.14], [0.33, 0.32, 0.31]);
  t.clay(h, 0.056);
  hump.forEach((p) => {
    for (const s of [-1, 1]) t.add(orb(0.065, 10, 8), 0x5d8236, { p: [p[0], 0.055, p[2] + s * 0.14] });
  });
  const dir: Vec3 = [0.35, 0, -1];
  const from = (x: number, y: number): Vec3 => [-0.78 + x * 0.944 - 1.05, 0.55 + y, 0.14 + 3 + x * 0.33];
  for (const s of [-1, 1]) {
    t.eye(h.hit(from(s * 0.13, 0.06), dir), 0.062);
    t.patch(h, from(s * 0.2, -0.08), dir, 0.065, 0.045, 0xe8604a, 1);
    t.add(rope([[-0.78 + s * 0.1, 0.82, 0.14], [-0.8 + s * 0.18, 1.02, 0.16]], 0.024, 6, 6), 0x7a4a2e);
    t.add(orb(0.05, 12, 8), 0xe8604a, { p: [-0.8 + s * 0.19, 1.04, 0.16], finish: "paint" });
  }
  t.line(h, [from(-0.08, -0.09), from(0, -0.125), from(0.08, -0.09)], dir, 0.015, 0x5a2a1c);
};

const chrysalis: Sculptor = (t) => {
  // Cành gỗ cắm trên đế, nhộng treo bằng sợi tơ, có vân đốt.
  t.foot(1.7, 0.4, 0.055, -0.45);
  t.add(rope([[-0.45, 1.66, 0], [-0.2, 1.86, 0], [0.2, 1.88, 0.02], [0.62, 1.8, 0]], 0.062, 20, 10), 0x8a5a38, { finish: "wood" });
  t.add(orb(0.064, 12, 8), 0x9c6a44, { p: [0.62, 1.8, 0], finish: "wood" });
  t.add(blade({ length: 0.44, width: 0.13, thick: 0.02, bend: 0.3, nu: 6, nv: 8 }), 0x86b354, { p: [-0.25, 1.86, 0], r: [0.3, 0.3, 0.7] });
  t.add(rope([[0.12, 1.86, 0], [0.12, 1.66, 0]], 0.026, 4, 8), 0xf3e6cc);
  const c = new Clay(0x9dbb57, 0.12)
    .limb([0.12, 1.32, 0], [0.12, 1.6, 0], 0.24, 0.08)
    .limb([0.12, 1.3, 0], [0.12, 0.74, 0], 0.26, 0.055, { k: 0.12 })
    .paint((p, _n, base) => {
      base.lerp(col(0x6f9340), 0.75 * (1 - smooth(0.0, 0.3, Math.abs(Math.sin((p.y - 0.7) * 14)))) * (1 - smooth(1.16, 1.26, p.y)));
      base.lerp(col(0xc9d684), 0.6 * smooth(1.3, 1.45, p.y));
    });
  t.clay(c, 0.042, "paint");
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    const h = c.hit([0.12 + Math.sin(a) * 2, 1.34, Math.cos(a) * 2], [-Math.sin(a), 0, -Math.cos(a)]);
    t.add(orb(0.024, 8, 6), 0xf0b23c, { p: [h.point.x, h.point.y, h.point.z], finish: "brass" });
  }
};

const worm: Sculptor = (t) => {
  const c = new Clay(0xe39a86, 0.1)
    .rope([[1.0, 0.13, -0.1], [0.62, 0.16, 0.12], [0.2, 0.42, 0.02], [-0.22, 0.2, -0.08], [-0.56, 0.2, 0.06], [-0.72, 0.62, 0.14]], [0.07, 0.15, 0.165, 0.17, 0.175, 0.19], {}, 18)
    .ball([-0.73, 0.68, 0.16], [0.215, 0.22, 0.21], { k: 0.1 })
    .paint((p, _n, base) => {
      const ring = smooth(0.55, 0.95, Math.sin(p.x * 26 + p.y * 9));
      if (p.y < 0.52) base.lerp(col(0xc87766), 0.55 * ring);
      if (p.y < 0.52) base.lerp(col(0xf4bda8), 0.8 * (1 - smooth(0.1, 0.17, Math.abs(p.x + 0.36))));
    });
  t.clay(c, 0.05);
  t.face(c, { at: [-0.73, 0.75, 3], gap: 0.092, eye: 0.05, smile: 0.055, smileY: 0.62, cheeks: 0.05, cheekY: 0.65, cheekGap: 0.145 });
};

const snail: Sculptor = (t) => {
  const c = new Clay(0xe9c79a, 0.12)
    .rope([[0.95, 0.07, 0], [0.4, 0.14, 0], [-0.3, 0.15, 0], [-0.68, 0.34, 0], [-0.78, 0.66, 0]], [0.05, 0.17, 0.19, 0.18, 0.17], {}, 12)
    .ball([-0.8, 0.72, 0], [0.22, 0.22, 0.21], { k: 0.1 })
    .limb([-0.8, 0.84, 0.1], [-0.88, 1.14, 0.16], 0.045, 0.035, { k: 0.05 })
    .limb([-0.8, 0.84, -0.1], [-0.88, 1.14, -0.16], 0.045, 0.035, { k: 0.05 })
    .flatten(0, 0.05);
  t.clay(c, 0.055);
  // Vỏ xoắn: một dải thuôn cuộn trên khối tròn dẹt.
  const S: Vec3 = [0.2, 0.68, 0];
  t.add(orb(1, 30, 20), 0xc9703f, { p: S, s: [0.52, 0.52, 0.3], finish: "paint" });
  for (const s of [-1, 1]) {
    const pts: Vec3[] = [];
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * TAU * 1.85 + 0.6;
      const q = 0.46 * (1 - i / 29);
      const z = 0.3 * Math.sqrt(Math.max(0, 1 - (q / 0.52) ** 2));
      pts.push([S[0] + Math.cos(a) * q, S[1] + Math.sin(a) * q, s * (z + 0.012)]);
    }
    t.add(rope(pts, 0.042, 44, 5), 0xf0b56a, { finish: "paint" });
    t.eye({ point: new THREE.Vector3(-0.885, 1.17, s * 0.17), normal: new THREE.Vector3(-0.5, 0, s).normalize() }, 0.052, { white: 1.5, tall: 1.1 });
    t.line(c, [[-0.92, 0.7, s * 3], [-0.86, 0.66, s * 3], [-0.79, 0.68, s * 3]], [0, 0, -s], 0.012, 0x7a4326);
    t.patch(c, [-0.76, 0.66, s * 3], [0, 0, -s], 0.05, 0.04, 0xf08a78, 1);
  }
};

const turtle: Sculptor = (t) => {
  const c = new Clay(0x9cb85c, 0.1)
    .ball([0, 0.27, 0], [0.62, 0.15, 0.5])
    .limb([-0.5, 0.34, 0.04], [-0.86, 0.56, 0.08], 0.16, 0.19, { k: 0.1 })
    .ball([-0.92, 0.62, 0.1], [0.24, 0.22, 0.22], { k: 0.1 })
    .limb([-0.36, 0.24, 0.36], [-0.5, 0.1, 0.52], 0.14, 0.13, { k: 0.08 })
    .limb([-0.36, 0.24, -0.36], [-0.5, 0.1, -0.5], 0.14, 0.13, { k: 0.08 })
    .limb([0.4, 0.24, 0.34], [0.5, 0.1, 0.48], 0.14, 0.13, { k: 0.08 })
    .limb([0.4, 0.24, -0.34], [0.5, 0.1, -0.46], 0.14, 0.13, { k: 0.08 })
    .limb([0.58, 0.24, 0], [0.82, 0.16, 0], 0.08, 0.03, { k: 0.08 })
    .flatten(0, 0.04);
  t.clay(c, 0.06);
  const shell = new Clay(0x5f7f3c, 0.05).ball([0, 0.36, 0], [0.66, 0.46, 0.55]).carve([0, -0.12, 0], [0.9, 0.42, 0.8], { k: 0.05 });
  t.clay(shell, 0.066, "paint");
  t.add(donut(1, 0.075, 40, 10), 0xd9b065, { p: [0, 0.34, 0], r: [Math.PI / 2, 0, 0], s: [0.63, 0.52, 0.8], finish: "paint" });
  const down: Vec3 = [0, -1, 0];
  t.plate(shell, [0, 3, 0], down, 0.2, 0.18, 0xa8b85a, 0, 0.025);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.26;
    t.plate(shell, [Math.cos(a) * 0.43, 3, Math.sin(a) * 0.36], down, 0.115, 0.1, 0x93a84c, 0, 0.02);
  }
  const dir: Vec3 = [0.45, 0, -1];
  for (const s of [-1, 1]) t.eye(c.hit([-0.94 + s * 0.1 - 1.35, 0.68, 3.1 + s * 0.045], dir), 0.05);
  t.line(c, [-0.07, 0, 0.07].map((x) => [-0.94 + x - 1.35, 0.55 - (x ? 0 : 0.022), 3.1 + x * 0.45] as const), dir, 0.013, 0x44562a);
};

export const CREATURES: Record<string, Sculptor> = {
  cat, dog, fox, rabbit, mouse, pig, cow, tiger, monkey, elephant, frog, tadpole, fish, whale, duck, bird, chick, chicken, egg, ant, bee, butterfly, caterpillar, chrysalis, worm, snail, turtle,
};
