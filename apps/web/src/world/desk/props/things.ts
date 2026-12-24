/** Đồ vật, bầu trời, xe cộ, thân thể. */
import * as THREE from "three";
import { Clay, type Vec3 } from "./clay";
import { Toy } from "./toy";
import { TAU, blade, box, donut, globe, orb, rod, rope, roundedPoly, slab, smooth, starShape, turned } from "./shapes";
import type { Sculptor } from "./types";

const col = (h: number) => new THREE.Color(h);
const FRONT: Vec3 = [0, 0, -1];
const HALF = Math.PI / 2;
const CORAL = 0xe8604a;
const MUSTARD = 0xf0b23c;
const CREAM = 0xfff3df;
const TEAL = 0x3f7f86;
const BLUE = 0x4a72b8;
const OAK = 0xd9a066;

/** Hình tròn chia đều: không lặp điểm đầu cuối nên vát cạnh không bị khía. */
const round = (r: number, n: number) => new THREE.Shape(Array.from({ length: n }, (_, i) => new THREE.Vector2(Math.cos((i / n) * TAU) * r, Math.sin((i / n) * TAU) * r)));

const star: Sculptor = (t) => {
  // Sao phồng kiểu gối: độ dày tăng dần vào tâm, hàn liền từ năm cánh.
  const c = new Clay(0xf3b63c, 0.2).ball([0, 0, 0], [0.42, 0.42, 0.3]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + HALF;
    c.limb([Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], [Math.cos(a) * 0.82, Math.sin(a) * 0.82, 0], 0.3, 0.115);
  }
  c.paint((p, _n, base) => {
    base.lerp(col(0xffd470), 0.7 * (1 - smooth(0.1, 0.6, Math.hypot(p.x, p.y))));
  });
  t.clay(c, 0.068, "paint");
  t.face(c, { at: [0, 0.06, 3], gap: 0.16, eye: 0.062, smile: 0.075, smileY: -0.09, cheeks: 0.075, cheekY: -0.06, cheekGap: 0.28 });
};

const ball: Sculptor = (t) => {
  const colors = [CORAL, CREAM, MUSTARD, CREAM, TEAL, CREAM];
  const tilt: Vec3 = [0.45, 0.5, 0.32];
  colors.forEach((c, i) => t.add(new THREE.SphereGeometry(0.8, 7, 24, (i / 6) * TAU, TAU / 6), c, { p: [0, 0.8, 0], r: tilt, finish: "paint" }));
  for (const s of [-1, 1]) {
    const v = new THREE.Vector3(0, s * 0.775, 0).applyEuler(new THREE.Euler(...tilt));
    t.add(orb(1, 22, 10), CREAM, { p: [v.x, v.y + 0.8, v.z], r: tilt, s: [0.17, 0.045, 0.17], finish: "paint" });
  }
};

const balloon: Sculptor = (t) => {
  t.add(
    turned([[0.001, 1.0], [0.05, 1.01], [0.2, 1.18], [0.42, 1.5], [0.55, 1.9], [0.52, 2.24], [0.34, 2.5], [0.001, 2.6]], 40, false, 5),
    (p) => col(0xe14f3e).lerp(col(0xf27a62), smooth(1.2, 2.5, p.y)),
    { finish: "gloss" },
  );
  t.add(turned([[0.1, 0.9], [0.115, 0.915], [0.05, 1.0], [0.04, 1.04]], 16), 0xc23f32, { finish: "paint" });
  t.add(rope([[0, 0.94, 0], [0.09, 0.7, 0.02], [-0.07, 0.42, 0], [0, 0.12, 0]], 0.017, 26, 6), 0xfbeed4);
  t.add(turned([[0.001, 0], [0.25, 0], [0.28, 0.03], [0.28, 0.12], [0.24, 0.16], [0.001, 0.17]], 30, true), 0xc98f55, { finish: "wood" });
  t.add(donut(0.05, 0.02, 14, 8), MUSTARD, { p: [0, 0.18, 0], finish: "brass" });
};

const block: Sculptor = (t) => {
  t.add(box(1.4, 1.4, 1.4, 0.13, 4), OAK, { p: [0, 0.7, 0], finish: "wood" });
  const plate = (r: Vec3, p: Vec3, color: number) => t.add(slab(roundedPoly([[-0.53, -0.53], [0.53, -0.53], [0.53, 0.53], [-0.53, 0.53]], 0.12), 0.07, 0.022, 5), color, { r, p, finish: "paint" });
  plate([0, 0, 0], [0, 0.7, 0.695], CORAL);
  plate([0, HALF, 0], [0.695, 0.7, 0], TEAL);
  plate([0, -HALF, 0], [-0.695, 0.7, 0], TEAL);
  plate([-HALF, 0, 0], [0, 1.395, 0], MUSTARD);
  plate([0, Math.PI, 0], [0, 0.7, -0.695], CORAL);
  t.add(slab(starShape(0.38, 0.19, 0.07), 0.06, 0.02, 4), CREAM, { p: [0, 0.685, 0.745], finish: "paint" });
  for (const s of [-1, 1]) t.add(slab(round(0.29, 22), 0.06, 0.02, 14), CREAM, { p: [s * 0.745, 0.7, 0], r: [0, s * HALF, 0], finish: "paint" });
};

/** Bút đứng, mũi hướng lên. */
const pencil: Sculptor = (t) => {
  const hex = (r: number) => roundedPoly(Array.from({ length: 6 }, (_, i) => [Math.cos((i / 6) * TAU + 0.52) * r, Math.sin((i / 6) * TAU + 0.52) * r] as const), 0.05);
  t.add(slab(hex(0.27), 1.62, 0.012, 3, 0.5), MUSTARD, { p: [0, 1.17, 0], r: [-HALF, 0, 0], finish: "paint" });
  t.add(turned([[0.268, 1.95], [0.1, 2.36], [0.095, 2.37]], 30, true), 0xf0cd9a, { finish: "wood" });
  t.add(turned([[0.262, 1.93], [0.262, 1.966]], 30, true), 0xf0cd9a, { finish: "wood" });
  t.add(turned([[0.098, 2.355], [0.04, 2.5], [0.02, 2.53], [0.001, 2.535]], 20, true), 0x3c3a48, { finish: "paint" });
  t.add(turned([[0.27, 0.2], [0.285, 0.21], [0.285, 0.25], [0.268, 0.265], [0.268, 0.29], [0.285, 0.305], [0.285, 0.36], [0.27, 0.37]], 30, true), 0xd9b169, { finish: "brass" });
  t.add(turned([[0.001, 0], [0.2, 0], [0.25, 0.05], [0.255, 0.22]], 30, true), 0xea8a80, { finish: "clay" });
};

/** Đúng màu nét sáp của bài vẽ (board/props.ts). */
const WAX = 0xe2301c;
const crayon: Sculptor = (t) => {
  t.add(turned([[0.001, 0], [0.25, 0], [0.28, 0.03], [0.28, 1.72], [0.255, 1.76], [0.19, 1.77], [0.085, 2.14], [0.05, 2.17], [0.001, 2.175]], 34, true), WAX, { finish: "paint" });
  t.add(turned([[0.282, 0.16], [0.296, 0.17], [0.296, 1.58], [0.282, 1.59]], 34, true), 0xe85c48, { finish: "matte" });
  for (const y of [0.26, 1.4]) t.add(turned([[0.297, y], [0.303, y + 0.006], [0.303, y + 0.084], [0.297, y + 0.09]], 34, true), 0xfff1dc, { finish: "matte" });
  t.add(slab(starShape(0.15, 0.075, 0.03), 0.05, 0.015, 3), 0xfff1dc, { p: [0, 0.88, 0.292], finish: "paint" });
};

const book: Sculptor = (t) => {
  const W = 1.16;
  const H = 1.52;
  const D = 0.36;
  t.add(box(W - 0.1, H - 0.12, D - 0.1, 0.02, 2), 0xf6ead2, { p: [0.02, H / 2, 0], finish: "matte" });
  for (let i = -2; i <= 2; i++) t.add(box(0.012, H - 0.125, 0.012, 0.004, 1), 0xdcc9a4, { p: [W / 2 - 0.03, H / 2, i * 0.05], finish: "matte" });
  for (const s of [-1, 1]) t.add(box(W, H, 0.06, 0.028, 3), CORAL, { p: [0, H / 2, s * (D / 2 - 0.03)], finish: "paint" });
  t.add(slab(roundedPoly([[-0.1, -D / 2], [0.02, -D / 2], [0.02, D / 2], [-0.1, D / 2]], 0.1), H, 0.02, 8), 0xcf4c3a, { p: [-W / 2 + 0.03, H / 2, 0], r: [-HALF, 0, 0], finish: "paint" });
  for (const y of [0.24, 1.28]) t.add(slab(roundedPoly([[-0.112, -D / 2 - 0.012], [0.024, -D / 2 - 0.012], [0.024, D / 2 + 0.012], [-0.112, D / 2 + 0.012]], 0.1), 0.05, 0.01, 8), MUSTARD, { p: [-W / 2 + 0.03, y, 0], r: [-HALF, 0, 0], finish: "brass" });
  t.add(slab(roundedPoly([[-0.4, -0.55], [0.4, -0.55], [0.4, 0.55], [-0.4, 0.55]], 0.1), 0.03, 0.01, 5), 0xf4c9a0, { p: [0.06, H / 2, D / 2 + 0.006], finish: "matte" });
  t.add(slab(starShape(0.29, 0.145, 0.05), 0.05, 0.018, 4), MUSTARD, { p: [0.06, H / 2 + 0.06, D / 2 + 0.03], finish: "paint" });
  t.add(box(0.42, 0.06, 0.03, 0.014, 2), CORAL, { p: [0.06, H / 2 - 0.36, D / 2 + 0.025], finish: "paint" });
  t.add(box(0.1, 0.44, 0.014, 0.006, 1), TEAL, { p: [0.3, H - 0.02 - 0.2 + 0.28, 0.02], r: [0, 0, 0.05], finish: "matte" });
};

const cup: Sculptor = (t) => {
  t.add(turned([[0.001, 0], [0.4, 0], [0.47, 0.04], [0.52, 0.16], [0.539, 0.84], [0.5395, 0.846], [0.545, 0.9], [0.52, 0.93], [0.485, 0.9], [0.47, 0.18], [0.4, 0.12], [0.001, 0.12]], 36, true), (p) => col(p.y > 0.845 || Math.hypot(p.x, p.z) < 0.39 + 0.13 * smooth(0.12, 0.9, p.y) ? CREAM : TEAL), { finish: "gloss" });
  t.add(turned([[0.542, 0.3], [0.556, 0.31], [0.558, 0.45], [0.546, 0.46]], 44, true), CREAM, { finish: "gloss" });
  t.add(turned([[0.001, 0.76], [0.478, 0.76]].reverse() as [number, number][], 40, true).scale(1, 1, 1), 0x8a5030, { finish: "gloss" });
  const c = new Clay(TEAL, 0.05).rope([[0.5, 0.72, 0], [0.8, 0.74, 0], [0.86, 0.48, 0], [0.74, 0.26, 0], [0.48, 0.24, 0]], [0.075, 0.07, 0.07, 0.07, 0.075], {}, 14);
  t.clay(c, 0.036, "gloss");
};

const coin: Sculptor = (t) => {
  t.add(turned([[0.001, -0.075], [0.56, -0.075], [0.58, -0.1], [0.68, -0.1], [0.7, -0.07], [0.7, 0.07], [0.68, 0.1], [0.58, 0.1], [0.56, 0.075], [0.001, 0.075]], 52, true), 0xf0bd52, { p: [0, 0.7, 0], r: [HALF, 0, 0], finish: "brass" });
  for (const s of [-1, 1]) t.add(slab(starShape(0.38, 0.19, 0.05), 0.07, 0.025, 4), 0xffd57c, { p: [0, 0.68, s * 0.09], finish: "brass" });
  t.add(box(0.7, 0.12, 0.44, 0.05), 0xc98f55, { p: [0, -0.02, 0], finish: "wood" });
};

const gift: Sculptor = (t) => {
  t.add(box(1.16, 0.86, 1.16, 0.07), TEAL, { p: [0, 0.43, 0], finish: "matte" });
  t.add(box(1.28, 0.26, 1.28, 0.07), 0x4f979c, { p: [0, 0.94, 0], finish: "matte" });
  for (const r of [0, HALF]) {
    t.add(box(0.24, 0.862, 1.19, 0.03, 2), CORAL, { p: [0, 0.432, 0], r: [0, r, 0], finish: "paint" });
    t.add(box(0.24, 0.27, 1.31, 0.03, 2), CORAL, { p: [0, 0.945, 0], r: [0, r, 0], finish: "paint" });
  }
  const c = new Clay(CORAL, 0.05).ball([0, 1.16, 0], [0.13, 0.11, 0.12]);
  for (const s of [-1, 1]) c.rope([[s * 0.05, 1.14, 0], [s * 0.34, 1.42, 0.02], [s * 0.54, 1.3, 0.02], [s * 0.36, 1.13, 0.02], [s * 0.05, 1.14, 0]], [0.055, 0.075, 0.08, 0.07, 0.05], {}, 14);
  t.clay(c, 0.044, "paint");
};

const umbrella: Sculptor = (t) => {
  // Tán tám múi: mỗi múi một mảnh nên đường may sắc nét.
  const R = 1.02;
  for (let i = 0; i < 8; i++) {
    const nu = 8;
    const nv = 10;
    const pos: number[] = [];
    const idx: number[] = [];
    for (const lay of [0, 1])
      for (let v = 0; v <= nv; v++)
        for (let u = 0; u <= nu; u++) {
          const q = v / nv;
          const a = ((i + u / nu) / 8) * TAU + 0.2;
          const sag = Math.sin((Math.PI * u) / nu);
          const r = R * Math.sin(q * 1.36) * (1 - 0.035 * sag * q);
          const y = 0.98 + 0.7 * Math.cos(q * 1.36) + 0.075 * sag * q * q - lay * 0.03;
          pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
        }
    const row = nu + 1;
    const half = row * (nv + 1);
    for (let v = 0; v < nv; v++)
      for (let u = 0; u < nu; u++) {
        const a = v * row + u;
        idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
        idx.push(half + a, half + a + 1, half + a + row, half + a + 1, half + a + row + 1, half + a + row);
      }
    for (let u = 0; u < nu; u++) {
      const a = nv * row + u;
      idx.push(a, half + a, a + 1, a + 1, half + a, half + a + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    t.add(g, i % 2 ? CREAM : CORAL, { finish: "paint" });
  }
  t.add(turned([[0.07, 1.66], [0.06, 1.7], [0.03, 1.8], [0.001, 1.84]], 14), MUSTARD, { finish: "brass" });
  t.add(rod(0.034, 0.034, 1.44, 12), 0xe0b27a, { p: [0, 0.98, 0], finish: "wood" });
  t.add(rope([[0, 0.36, 0], [0, 0.18, 0], [0.09, 0.06, 0], [0.2, 0.08, 0], [0.24, 0.2, 0]], 0.055, 22, 10), 0x8a5a38, { finish: "wood" });
  t.add(orb(0.056, 12, 8), 0x8a5a38, { p: [0.24, 0.2, 0], finish: "wood" });
};

const house: Sculptor = (t) => {
  const wall = new THREE.Shape();
  wall.moveTo(-0.66, 0);
  wall.lineTo(0.66, 0);
  wall.lineTo(0.66, 0.92);
  wall.lineTo(0, 1.56);
  wall.lineTo(-0.66, 0.92);
  wall.closePath();
  t.add(slab(wall, 1.1, 0.035, 2, 0.5), 0xfbeed4, { p: [0, 0.08, 0], finish: "wood" });
  t.add(box(1.62, 0.14, 1.4, 0.05), 0xc98f55, { p: [0, 0.07, 0], finish: "wood" });
  // Mái: hai tấm úp vào nhau, đỉnh có thanh nóc che khe.
  for (const s of [-1, 1]) {
    const roof = slab(roundedPoly([[0, 0], [1.13, 0], [1.13, 0.13], [0, 0.13]], 0.05), 1.42, 0.035, 4);
    t.add(roof, CORAL, { p: [0, 1.61, 0], r: [0, 0, s > 0 ? -0.77 : Math.PI + 0.77], s: [1, s > 0 ? 1 : -1, 1], finish: "paint" });
  }
  t.add(rope([[0, 1.72, -0.71], [0, 1.72, 0.71]], 0.085, 4, 14), 0xcf4c3a, { finish: "paint" });
  for (const s of [-1, 1]) t.add(orb(0.085, 14, 10), 0xcf4c3a, { p: [0, 1.72, s * 0.71], finish: "paint" });
  t.add(box(0.24, 0.6, 0.24, 0.03, 1), 0xd9a88a, { p: [0.42, 1.62, -0.2], finish: "clay" });
  t.add(box(0.32, 0.1, 0.32, 0.035, 1), 0xb9745a, { p: [0.42, 1.94, -0.2], finish: "clay" });
  const door = new THREE.Shape();
  door.moveTo(-0.17, 0);
  door.lineTo(0.17, 0);
  door.lineTo(0.17, 0.36);
  door.absarc(0, 0.36, 0.17, 0, Math.PI, false);
  door.closePath();
  t.add(slab(door, 0.07, 0.02, 12), TEAL, { p: [-0.24, 0.12, 0.56], finish: "paint" });
  t.add(orb(0.03, 10, 8), MUSTARD, { p: [-0.13, 0.34, 0.605], finish: "brass" });
  const pane = (x: number, y: number, z: number, r: number) => {
    t.add(box(0.36, 0.36, 0.06, 0.03, 1), 0xd9a066, { p: [x, y, z], r: [0, r, 0], finish: "wood" });
    t.add(box(0.27, 0.27, 0.07, 0.02, 1), 0xffd98a, { p: [x, y, z], r: [0, r, 0], finish: "glow" });
    t.add(box(0.03, 0.28, 0.085, 0.01, 1), 0xd9a066, { p: [x, y, z], r: [0, r, 0], finish: "wood" });
    t.add(box(0.28, 0.03, 0.085, 0.01, 1), 0xd9a066, { p: [x, y, z], r: [0, r, 0], finish: "wood" });
  };
  pane(0.3, 0.62, 0.56, 0);
  pane(0.67, 0.6, 0, HALF);
  pane(-0.67, 0.6, 0, HALF);
  t.add(donut(0.12, 0.03, 22, 8), 0xd9a066, { p: [0, 1.17, 0.56], finish: "wood" });
  t.add(rod(0.11, 0.11, 0.04, 22), 0xffd98a, { p: [0, 1.17, 0.555], r: [HALF, 0, 0], finish: "glow" });
  for (const [x, r] of [[0.52, 0.13], [0.34, 0.1], [-0.56, 0.12]] as const) t.add(globe((d) => d.multiplyScalar(r * (1 + 0.06 * Math.sin(d.x * 9) * Math.sin(d.y * 9))), 14, 9), 0x7c9a4e, { p: [x, 0.2, 0.62] });
};

const heart: Sculptor = (t) => {
  const c = new Clay(0xdf4a44, 0.12).limb([0.27, 1.0, 0], [0, 0.26, 0], 0.36, 0.13).limb([-0.27, 1.0, 0], [0, 0.26, 0], 0.36, 0.13, { k: 0.14 }).ball([0, 0.68, 0], [0.42, 0.36, 0.3], { k: 0.2 });
  t.clay(c, 0.062, "paint");
  t.face(c, { at: [0, 0.86, 3], gap: 0.2, eye: 0.066, smile: 0.085, smileY: 0.68, cheeks: 0.08, cheekY: 0.72, cheekGap: 0.33, blush: 0xffb09a });
};

const stone: Sculptor = (t) => {
  const c = new Clay(0x9c9a94, 0.12)
    .box([0, 0.36, 0], [0.62, 0.38, 0.46], 0.26, { rot: [0.1, 0.3, 0.08] })
    .ball([-0.3, 0.52, 0.05], [0.4, 0.34, 0.36], { k: 0.25 })
    .flatten(0, 0.08)
    .paint((p, n, base) => {
      base.lerp(col(0xc3bfb4), 0.6 * smooth(0.1, 1, n.y));
      base.lerp(col(0x77756f), 0.35 * smooth(0.3, 0.9, Math.sin(p.x * 7 + p.y * 5) * Math.sin(p.z * 8 + 1)));
    });
  t.clay(c, 0.074);
  const m = new Clay(0xb3a997, 0.1).ball([0.66, 0.17, 0.4], [0.27, 0.2, 0.23], { rot: [0, 0.4, 0.1] }).flatten(0, 0.05);
  t.clay(m, 0.055);
};

const soap: Sculptor = (t) => {
  t.add(turned([[0.001, 0], [0.7, 0], [0.86, 0.06], [0.9, 0.12], [0.86, 0.14], [0.68, 0.1], [0.001, 0.09]], 44, true), 0xd9a066, { s: [1.05, 1, 0.78], finish: "wood" });
  const c = new Clay(0xf2a59a, 0.1).box([0, 0.34, 0], [0.62, 0.25, 0.41], 0.2).carve([0, 0.72, 0], [0.42, 0.17, 0.25], { k: 0.08 });
  t.clay(c, 0.062, "gloss");
  for (const [x, y, z, r] of [[-0.42, 0.72, 0.1, 0.17], [-0.18, 0.68, 0.28, 0.12], [-0.62, 0.58, 0.28, 0.1], [0.4, 0.68, -0.05, 0.13], [0.56, 0.62, 0.2, 0.08], [-0.24, 0.94, 0.06, 0.09], [0.06, 0.16, 0.56, 0.09], [0.24, 0.14, 0.55, 0.06]] as const) t.add(orb(r, 14, 10), (_p, n) => col(0xe4f3f4).lerp(col(0xf4c9d4), smooth(0, 1, n.x)).lerp(col(0xa9d8e4), smooth(0, 1, -n.y)), { p: [x, y, z], finish: "water" });
};

const lightbulb: Sculptor = (t) => {
  t.add(turned([[0.22, 0.5], [0.24, 0.6], [0.36, 0.86], [0.5, 1.12], [0.52, 1.36], [0.42, 1.62], [0.22, 1.76], [0.001, 1.8]], 32, false, 3), (p) => col(0xffd668).lerp(col(0xfff1b8), smooth(0.5, 1.5, p.y)), { finish: "glow" });
  for (const y of [0.26, 0.35, 0.44, 0.53]) t.add(donut(0.215, 0.05, 22, 7), 0xcfc6b8, { p: [0, y, 0], r: [HALF, 0, 0], finish: "brass" });
  t.add(turned([[0.001, 0], [0.3, 0], [0.32, 0.03], [0.32, 0.12], [0.24, 0.17], [0.2, 0.24], [0.2, 0.55]], 30, true), 0x8a5a38, { finish: "wood" });
};

/* ------------------------------ hình phẳng: gỗ sơn dày ------------------------------ */
const tile = (shape: () => THREE.Shape, color: number, base = 0.9): Sculptor => (t) => {
  t.add(slab(shape(), 0.34, 0.06, 26), color, { finish: "paint" });
  t.add(box(base, 0.14, 0.62, 0.05), 0xc98f55, { p: [0, -0.86, 0], finish: "wood" });
};
const circle = tile(() => round(0.84, 48), CORAL);
const square = tile(() => roundedPoly([[-0.76, -0.82], [0.76, -0.82], [0.76, 0.7], [-0.76, 0.7]], 0.07), 0xef9440, 1.2);
const triangle = tile(() => roundedPoly([[-0.96, -0.82], [0.96, -0.82], [0, 0.84]], 0.09), MUSTARD, 1.4);
const rectangle = tile(() => roundedPoly([[-1.1, -0.82], [1.1, -0.82], [1.1, 0.4], [-1.1, 0.4]], 0.07), 0x7ba650, 1.6);

/* ------------------------------ trời đất ------------------------------ */

const sun: Sculptor = (t) => {
  t.foot(0.8, 0.44, 0.06);
  const c = new Clay(0xf6b83a, 0.05).ball([0, 1.42, 0], [0.56, 0.56, 0.36]);
  t.clay(c, 0.062, "glow");
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const long = i % 2 === 0;
    t.add(blade({ length: long ? 0.4 : 0.28, width: long ? 0.13 : 0.1, thick: 0.075, belly: 0.32, cup: 0, nu: 4, nv: 9 }), long ? 0xee8a34 : 0xf7c552, { p: [Math.sin(a) * 0.56, 1.42 + Math.cos(a) * 0.56, 0], r: [0, 0, -a], finish: "glow" });
  }
  t.face(c, { at: [0, 1.48, 3], gap: 0.2, eye: 0.072, smile: 0.1, smileY: 1.27, cheeks: 0.1, cheekY: 1.31, cheekGap: 0.34, blush: 0xec7a50 });
};

const moon: Sculptor = (t) => {
  t.foot(0.52, 0.44, 0.06, -0.04);
  const c = new Clay(0xf5d27a, 0.05).ball([0, 1.12, 0], [0.74, 0.74, 0.32]).carve([0.44, 1.34, 0], [0.58, 0.58, 0.9], { k: 0.1 });
  c.paint((p, _n, base) => {
    for (const [x, y, r] of [[-0.5, 1.3, 0.09], [-0.12, 0.56, 0.08], [0.2, 0.62, 0.05]] as const) base.lerp(col(0xdca94c), 0.6 * (1 - smooth(r * 0.5, r * 1.2, Math.hypot(p.x - x, p.y - y))));
  });
  t.clay(c, 0.058, "glow");
  t.line(c, [[-0.42, 1.06, 3], [-0.36, 1.025, 3], [-0.29, 1.05, 3]], FRONT, 0.018, 0x5a3a26);
  t.line(c, [[-0.36, 0.86, 3], [-0.28, 0.82, 3], [-0.2, 0.85, 3]], FRONT, 0.015, 0x5a3a26);
  t.patch(c, [-0.47, 0.9, 3], FRONT, 0.085, 0.06, 0xee8a62, 1);
  t.add(slab(starShape(0.17, 0.085, 0.03), 0.1, 0.03, 4), MUSTARD, { p: [0.42, 1.42, 0], finish: "glow" });
  t.add(rope([[0.42, 1.57, 0], [0.42, 1.78, 0]], 0.01, 3, 5), CREAM);
};

const earth: Sculptor = (t) => {
  const O: Vec3 = [0, 1.12, 0];
  const c = new Clay(0x4b9ab8).ball(O, 0.73).paint((p, _n, base) => {
    base.lerp(col(0x3a7fa8), 0.6 * smooth(1.2, 0.4, p.y));
  });
  t.clay(c, 0.1, "paint");
  // Lục địa: miếng đất cán mỏng dán lên quả cầu, bờ biển lượn bằng hàm viền.
  const land = [[0.15, 0.42, 0.89, 0.34, 0.3], [0.3, -0.3, 0.9, 0.2, 0.32], [-0.72, 0.42, 0.54, 0.3, 0.27], [-0.55, -0.35, 0.76, 0.2, 0.26], [0.9, 0.2, 0.36, 0.26, 0.34], [0.9, -0.3, -0.3, 0.26, 0.2], [-0.3, 0.45, -0.84, 0.4, 0.3], [0.45, 0.1, -0.88, 0.24, 0.32], [-0.9, -0.1, -0.4, 0.24, 0.28]] as const;
  land.forEach(([x, y, z, rx, ry], i) => {
    const coast = (a: number) => 1 + 0.16 * Math.sin(a * 2 + i * 1.7) + 0.12 * Math.sin(a * 3 + i * 2.9) + 0.06 * Math.sin(a * 5 + i);
    t.plate(c, [O[0] + x * 1.4, O[1] + y * 1.4, O[2] + z * 1.4], [-x, -y, -z], rx, ry, i % 3 === 1 ? 0xb9b45e : 0x7ba650, i * 0.8, 0.026, coast);
  });
  const pole = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(0, 0, -0.42));
  for (const s of [-1, 1]) t.plate(c, [pole.x * s * 1.4, 1.12 + pole.y * s * 1.4, 0], [-pole.x * s, -pole.y * s, 0], 0.25, 0.25, 0xfaf4e8, 0, 0.03, (a) => 1 + 0.1 * Math.sin(a * 5));
  t.add(donut(0.87, 0.04, 44, 10, Math.PI * 1.02), 0xe6b653, { p: [0, 1.12, 0], r: [0, 0, HALF + Math.PI - 0.42], finish: "brass" });
  for (const s of [-1, 1]) {
    t.add(rod(0.03, 0.03, 0.2, 10), 0xe6b653, { p: [pole.x * s * 0.8, 1.12 + pole.y * s * 0.8, 0], r: [0, 0, -0.42], finish: "brass" });
    t.add(orb(0.062, 12, 8), 0xe6b653, { p: [pole.x * s * 0.87, 1.12 + pole.y * s * 0.87, 0], finish: "brass" });
  }
  t.add(turned([[0.001, 0], [0.46, 0], [0.5, 0.04], [0.5, 0.1], [0.4, 0.15], [0.14, 0.19], [0.09, 0.28]], 36, true), 0x8a5a38, { p: [-0.18, 0, 0], finish: "wood" });
};

const CLOUD: [number, number, number, number][] = [[0, 0.62, 0, 0.5], [0.52, 0.5, 0.04, 0.38], [-0.54, 0.48, 0.02, 0.38], [0.24, 0.92, -0.02, 0.36], [-0.2, 0.86, 0.04, 0.33], [0.04, 0.46, 0.3, 0.34], [0.86, 0.36, 0, 0.24], [-0.87, 0.35, 0, 0.23]];
const puff = (tone: (y: number) => THREE.Color) => {
  const c = new Clay(0xf7f3ec, 0.16);
  for (const [x, y, z, r] of CLOUD) c.ball([x, y, z], r);
  return c.flatten(0.14, 0.16).paint((p, n, base) => {
    base.copy(tone(p.y + n.y * 0.15));
  });
};

const cloud: Sculptor = (t) => {
  const c = puff((y) => col(0xb4c4d2).lerp(col(0xfdf9f2), smooth(0.05, 0.7, y)));
  t.clay(c, 0.078, "matte");
  t.face(c, { at: [0, 0.62, 3], gap: 0.19, eye: 0.068, smile: 0.085, smileY: 0.44, cheeks: 0.095, cheekY: 0.47, cheekGap: 0.33 });
};

const dropShape = (r: number, h: number) => turned([[0.001, 0], [r * 0.55, 0.05 * h], [r * 0.95, 0.22 * h], [r, 0.38 * h], [r * 0.72, 0.6 * h], [r * 0.3, 0.82 * h], [0.001, h]], 14, false, 2);
const waterDrop: Sculptor = (t) => {
  const c = new Clay(0x5fb4d2, 0.3).ball([0, 0.56, 0], [0.55, 0.55, 0.52]).limb([0, 0.7, 0], [0.03, 1.5, 0], 0.4, 0.035, { k: 0.2 }).paint((p, n, base) => {
    base.lerp(col(0x2f82b0), 0.6 * (1 - smooth(0, 0.8, p.y)));
    base.lerp(col(0xbfe8f2), 0.7 * smooth(0.5, 1.5, p.y) + 0.25 * smooth(0.6, 1, n.y));
  });
  t.clay(c, 0.062, "water");
  t.face(c, { at: [0, 0.68, 3], gap: 0.19, eye: 0.072, smile: 0.09, smileY: 0.47, cheeks: 0.09, cheekY: 0.51, cheekGap: 0.33 });
};

const rain: Sculptor = (t) => {
  // Mây nặng nước, giọt nước là chân đỡ: đứng được trên bàn mà vẫn thấy đang mưa.
  const c = new Clay(0x8fa3b4, 0.16);
  for (const [x, y, z, r] of CLOUD) c.ball([x, y + 0.86, z], r);
  c.flatten(1.0, 0.16).paint((p, n, base) => {
    base.copy(col(0x66809a)).lerp(col(0xe2e5e4), smooth(0.95, 1.7, p.y + n.y * 0.15));
  });
  t.clay(c, 0.084, "matte");
  for (const [x, z, s, y] of [[-0.62, 0.05, 0.9, 0], [-0.22, 0.22, 1, 0.34], [0.16, 0.05, 0.95, 0], [0.56, 0.12, 1, 0.3], [-0.42, -0.2, 0.9, 0.42], [0.4, -0.25, 0.9, 0]] as const) {
    t.add(dropShape(0.115 * s, 0.4 * s), 0x57aed0, { p: [x, y, z], finish: "water" });
    t.add(rope([[x, y + 0.36, z], [x, 1.12, z]], 0.011, 3, 5), 0xd6e8ec);
  }
  t.face(c, { at: [0, 1.48, 3], gap: 0.19, eye: 0.068, smile: 0.075, smileY: 1.31, cheeks: 0.095, cheekY: 1.33, cheekGap: 0.33 });
};

const rainbow: Sculptor = (t) => {
  [0xe8604a, 0xf0954a, 0xf2c14a, 0x86ad58, 0x4f8fb4].forEach((c, i) => {
    const g = slab(
      (() => {
        const R = 1.22 - i * 0.155;
        const s = new THREE.Shape();
        s.absarc(0, 0, R, 0, Math.PI, false);
        s.absarc(0, 0, R - 0.15, Math.PI, 0, true);
        s.closePath();
        return s;
      })(),
      0.36 - i * 0.012,
      0.045,
      20,
    );
    t.add(g, c, { p: [0, 0.12, 0], finish: "paint" });
  });
  for (const s of [-1, 1]) {
    const c = new Clay(0xfdf8ee, 0.12).ball([s * 0.86, 0.24, 0.08], [0.32, 0.26, 0.3]).ball([s * 1.16, 0.18, 0.1], [0.24, 0.2, 0.24]).ball([s * 0.58, 0.17, 0.1], [0.2, 0.18, 0.22]).flatten(0, 0.06);
    t.clay(c, 0.07, "matte");
  }
};

const ice: Sculptor = (t) => {
  for (const [x, y, z, r, s] of [[-0.36, 0.36, 0.05, 0.3, 0.7], [0.42, 0.34, 0.12, -0.35, 0.66], [0.02, 0.98, 0.04, 0.7, 0.62]] as const) {
    t.clay(new Clay(0xb4e0ea, 0.05).box([x, y, z], [s / 2, s / 2, s / 2], 0.1, { rot: [0, r, 0] }).carve([x, y + s * 0.62, z], [s * 0.36, s * 0.18, s * 0.36], { k: 0.06 }).paint((p, n, base) => {
      base.lerp(col(0xeefafa), 0.8 * smooth(0.2, 1, n.y) + 0.3 * smooth(0.2, 0.5, Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) / s));
      base.lerp(col(0x77b9d2), 0.45 * smooth(0, 1, -n.y + 0.2));
    }), 0.058, "water");
  }
};

const mountain: Sculptor = (t) => {
  const c = new Clay(0x7d8f86, 0.16)
    .limb([0, 0.1, 0], [0, 1.42, 0], 0.76, 0.1)
    .limb([0.72, 0.05, 0.1], [0.66, 0.86, 0.08], 0.52, 0.08)
    .limb([-0.74, 0.05, 0.12], [-0.68, 0.62, 0.12], 0.46, 0.08)
    .flatten(0, 0.12)
    .paint((p, n, base) => {
      base.lerp(col(0x86a84e), 1 - smooth(0.12, 0.5, p.y + 0.06 * Math.sin(p.x * 11) * Math.sin(p.z * 9)));
      base.lerp(col(0xa9b0a4), 0.4 * smooth(0.2, 0.9, n.y));
    });
  t.clay(c, 0.078);
  const drip = (a: number) => 1 + 0.2 * Math.sin(a * 5 + 1) + 0.07 * Math.sin(a * 3);
  t.plate(c, [0, 4, 0], [0, -1, 0], 0.3, 0.3, 0xfbf6ec, 0, 0.035, drip);
  t.plate(c, [0.665, 4, 0.08], [0, -1, 0], 0.2, 0.2, 0xfbf6ec, 1, 0.03, drip);
};

/* ------------------------------ thân thể ------------------------------ */

const hand: Sculptor = (t) => {
  const c = new Clay(0xf9c6a2, 0.1)
    .box([0, 0.92, 0], [0.36, 0.36, 0.17], 0.16)
    .limb([-0.27, 1.2, 0], [-0.36, 1.66, 0], 0.105, 0.09)
    .limb([-0.09, 1.24, 0], [-0.12, 1.84, 0], 0.11, 0.095)
    .limb([0.1, 1.24, 0], [0.12, 1.8, 0], 0.108, 0.093)
    .limb([0.27, 1.18, 0], [0.34, 1.58, 0], 0.096, 0.08)
    .limb([0.26, 0.82, 0.03], [0.68, 1.16, 0.08], 0.135, 0.1)
    .limb([0, 0.7, 0], [0, 0.4, 0], 0.22, 0.2)
    .carve([-0.02, 0.98, 0.33], [0.22, 0.2, 0.18], { k: 0.12 });
  t.clay(c, 0.058);
  t.patch(c, [-0.1, 0.92, 3], FRONT, 0.2, 0.16, 0xf0a184, 1);
  t.add(turned([[0.001, 0], [0.34, 0], [0.37, 0.03], [0.34, 0.42], [0.001, 0.42]], 32, true), BLUE, { s: [1, 1, 0.8] });
  t.add(donut(0.33, 0.085, 32, 12), 0xfff3df, { p: [0, 0.45, 0], r: [HALF, 0, 0], s: [1, 0.8, 1] });
};

const tooth: Sculptor = (t) => {
  const c = new Clay(0xfdf6e6, 0.18)
    .box([0, 0.98, 0], [0.56, 0.42, 0.42], 0.3)
    .limb([0.26, 0.8, 0], [0.3, 0.17, 0], 0.27, 0.13, { mirror: true, k: 0.12 })
    .carve([0, 1.52, 0], [0.24, 0.2, 0.6], { k: 0.18 })
    .paint((p, _n, base) => {
      base.lerp(col(0xf0d9b4), 0.75 * (1 - smooth(0.1, 0.55, p.y)));
    });
  t.clay(c, 0.064, "gloss");
  t.face(c, { at: [0, 1.02, 3], gap: 0.21, eye: 0.074, smile: 0.095, smileY: 0.82, cheeks: 0.095, cheekY: 0.85, cheekGap: 0.35 });
};

const bone: Sculptor = (t) => {
  const c = new Clay(0xf8ecd4, 0.09).limb([-0.62, 0.36, 0], [0.62, 0.36, 0], 0.15, 0.15);
  for (const s of [-1, 1]) c.ball([s * 0.72, 0.52, 0], [0.21, 0.2, 0.18]).ball([s * 0.72, 0.2, 0], [0.21, 0.2, 0.18]);
  t.clay(c, 0.052, "paint");
};

/* ------------------------------ xe, thuyền ------------------------------ */

const wheel = (t: Toy, x: number, z: number, r: number) => {
  const s = Math.sign(z);
  t.add(turned([[r * 0.5, -0.1], [r * 0.8, -0.1], [r * 0.95, -0.075], [r, -0.03], [r, 0.03], [r * 0.95, 0.075], [r * 0.8, 0.1], [r * 0.5, 0.1]], 24, true), 0x3d3436, { p: [x, r, z], r: [HALF, 0, 0], finish: "clay" });
  t.add(turned([[r * 0.6, 0], [r * 0.58, 0.035], [r * 0.2, 0.05], [0.001, 0.055]], 16, true), CREAM, { p: [x, r, z + s * 0.085], r: [s * HALF, 0, 0], finish: "paint" });
  t.add(orb(r * 0.2, 8, 6), MUSTARD, { p: [x, r, z + s * 0.135], finish: "brass" });
};

const car: Sculptor = (t) => {
  const c = new Clay(0xe2533f, 0.12)
    .box([0, 0.5, 0], [1.02, 0.27, 0.5], 0.21)
    .box([0.06, 0.88, 0], [0.56, 0.3, 0.42], 0.2, { k: 0.12 });
  for (const x of [-0.58, 0.58]) c.carve([x, 0.24, 0], [0.31, 0.31, 2], { k: 0.03 });
  t.clay(c, 0.068, "paint");
  const glass = (g: THREE.BufferGeometry, p: Vec3, r: Vec3 = [0, 0, 0]) => t.add(g, 0xcfe6e4, { p, r, finish: "gloss" });
  for (const s of [-1, 1]) {
    glass(slab(roundedPoly([[-0.2, -0.13], [0.2, -0.13], [0.2, 0.14], [-0.1, 0.14]], 0.05), 0.05, 0.015, 2), [-0.18, 0.9, s * 0.415]);
    glass(slab(roundedPoly([[-0.18, -0.13], [0.22, -0.13], [0.14, 0.14], [-0.18, 0.14]], 0.05), 0.05, 0.015, 2), [0.29, 0.9, s * 0.415]);
    for (const x of [-0.58, 0.58]) wheel(t, x, s * 0.44, 0.24);
    t.add(orb(1, 14, 7), 0xffe3a0, { p: [-0.985, 0.55, s * 0.28], s: [0.06, 0.1, 0.1], finish: "glow" });
    t.add(orb(1, 10, 6), 0xb8322a, { p: [1.0, 0.56, s * 0.3], s: [0.04, 0.07, 0.08], finish: "gloss" });
    t.add(box(0.14, 0.03, 0.03, 0.013, 1), 0xe6b653, { p: [0.06, 0.66, s * 0.505], finish: "brass" });
  }
  glass(slab(roundedPoly([[-0.3, -0.12], [0.3, -0.12], [0.26, 0.13], [-0.26, 0.13]], 0.05), 0.05, 0.015, 2), [-0.475, 0.9, 0], [0, -HALF, 0]);
  glass(slab(roundedPoly([[-0.3, -0.12], [0.3, -0.12], [0.26, 0.13], [-0.26, 0.13]], 0.05), 0.05, 0.015, 2), [0.6, 0.9, 0], [0, HALF, 0]);
  for (const s of [-1, 1]) t.add(box(0.12, 0.1, 0.96, 0.045, 1), CREAM, { p: [s * 0.99, 0.36, 0], finish: "paint" });
};

const bus: Sculptor = (t) => {
  t.add(box(2.3, 0.98, 0.92, 0.17, 3), 0xf0b23c, { p: [0, 0.8, 0], finish: "paint" });
  t.add(box(2.16, 0.12, 0.8, 0.06), CREAM, { p: [0, 1.3, 0], finish: "paint" });
  t.add(box(2.32, 0.1, 0.94, 0.04, 2), CORAL, { p: [0, 0.62, 0], finish: "paint" });
  for (const s of [-1, 1]) {
    for (const x of [-0.32, 0.14, 0.6]) t.add(box(0.37, 0.36, 0.05, 0.024, 1), 0xcfe6e4, { p: [x, 0.96, s * 0.452], finish: "gloss" });
    t.add(box(0.36, 0.72, 0.05, 0.024, 1), 0xcfe6e4, { p: [-0.79, 0.78, s * 0.452], finish: "gloss" });
    for (const x of [-0.66, 0.66]) wheel(t, x, s * 0.4, 0.25);
    t.add(orb(1, 12, 8), 0xffe9b0, { p: [-1.14, 0.52, s * 0.28], s: [0.05, 0.09, 0.09], finish: "glow" });
  }
  t.add(box(0.05, 0.4, 0.7, 0.024, 1), 0xcfe6e4, { p: [-1.132, 0.98, 0], finish: "gloss" });
};

const boat: Sculptor = (t) => {
  // Thân thuyền gỗ hai lớp, buồm vải phồng.
  const hull = (s: number) =>
    globe((d) => {
      const q = Math.max(-1, Math.min(1, d.x));
      const wide = 0.42 * Math.pow(1 - Math.abs(q) ** 2.4, 0.62);
      const sheer = 0.12 * q * q;
      const y = d.y > 0 ? 0.46 + sheer - 0.1 * Math.pow(d.y, 0.4) * smooth(0.99, 0.8, Math.hypot(d.x, d.z)) : 0.46 + sheer + d.y * 0.42;
      const lat = d.z / Math.max(0.05, Math.sqrt(1 - q * q));
      return new THREE.Vector3(q * 0.98 * s * (1 - 0.18 * Math.max(0, -d.y)), y, lat * wide * s);
    }, 48, 34);
  t.add(hull(1), (p) => {
    // Tính ngược vĩ độ để vạch sơn chạy đúng theo một hàng đỉnh, không lởm chởm.
    let lat = 0;
    for (let i = 0; i < 4; i++) lat = (p.y - 0.46 - 0.12 * (p.x / (0.98 * (1 - 0.18 * Math.max(0, -lat)))) ** 2) / 0.42;
    return col(lat > -0.42 ? CREAM : CORAL);
  }, { finish: "paint" });
  t.add(rod(0.045, 0.036, 1.5, 14), 0x8a5a38, { p: [0.02, 1.12, 0], finish: "wood" });
  const sail = (pts: [number, number][]) => slab(roundedPoly(pts, 0.05), 0.045, 0.014, 5);
  t.add(sail([[0.1, 0.66], [0.92, 0.72], [0.1, 1.82]]), 0xfff3df, { finish: "matte" });
  t.add(sail([[-0.06, 0.66], [-0.72, 0.72], [-0.06, 1.6]]), MUSTARD, { finish: "matte" });
  t.add(rope([[0.02, 0.62, 0], [0.95, 0.68, 0]], 0.032, 4, 8), 0x8a5a38, { finish: "wood" });
  t.add(slab(roundedPoly([[0, 0], [0.32, 0.09], [0, 0.18]], 0.02), 0.035, 0.01, 3), CORAL, { p: [0.05, 1.7, 0], finish: "matte" });
  t.add(orb(0.05, 12, 8), MUSTARD, { p: [0.02, 1.89, 0], finish: "brass" });
};

export const THINGS: Record<string, Sculptor> = {
  star, ball, balloon, block, pencil, crayon, book, cup, coin, gift, umbrella, house, heart, stone, soap, lightbulb, circle, square, triangle, rectangle, sun, moon, earth, cloud, "water-drop": waterDrop, rain, rainbow, ice, mountain, hand, tooth, bone, car, bus, boat,
};
