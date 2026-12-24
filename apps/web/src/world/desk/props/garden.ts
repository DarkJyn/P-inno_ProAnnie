/** Trái cây, món ăn, cây cỏ. */
import * as THREE from "three";
import { Clay, type Vec3 } from "./clay";
import { Toy } from "./toy";
import { TAU, blade, donut, globe, lerp, orb, rod, rope, seeded, slab, smooth, turned } from "./shapes";
import type { Sculptor } from "./types";

const col = (h: number) => new THREE.Color(h);
const FRONT: Vec3 = [0, 0, -1];
const LEAF = 0x7ba650;
const LEAF_DARK = 0x55843f;
const WOOD = 0x7a4a2e;

/** Lá hai tông, gân giữa sáng. */
const leafTint = (L: number, base = LEAF_DARK, tip = LEAF) => (p: THREE.Vector3) =>
  col(base).lerp(col(tip), smooth(0, 0.8, p.y / L)).lerp(col(0xc9dc8a), 0.55 * (1 - smooth(0.008, 0.035, Math.abs(p.x))));

const apple: Sculptor = (t) => {
  t.add(
    globe((d) => {
      const s = Math.hypot(d.x, d.z);
      const lon = Math.atan2(d.z, d.x);
      const top = Math.exp(-((s / 0.34) ** 2));
      const lobes = 1 + 0.028 * Math.cos(lon * 5) * smooth(0.3, -0.9, d.y);
      const r = 0.94 * lobes * (1 - 0.1 * smooth(0.1, -1, d.y));
      return new THREE.Vector3(d.x * r, d.y * 0.84 - (d.y > 0 ? 0.3 : -0.16) * top, d.z * r);
    }, 44, 30),
    (p) => {
      const s = Math.hypot(p.x, p.z);
      const lon = Math.atan2(p.z, p.x);
      const streak = 0.5 + 0.5 * Math.sin(lon * 17 + 2 * Math.sin(lon * 5));
      const c = col(0xd63a2c).lerp(col(0xb82a28), 0.5 * smooth(0.2, -0.8, p.y));
      return c.lerp(col(0xf2b34a), Math.min(1, (p.y > 0 ? 1 - smooth(0.1, 0.42 + 0.14 * streak, s) : 0) + 0.12 * streak * smooth(-0.2, 0.6, p.y)));
    },
    { finish: "paint" },
  );
  t.add(rope([[0, 0.46, 0], [0.03, 0.78, 0], [0.12, 1.04, 0.02]], 0.05, 10, 8), WOOD, { finish: "wood" });
  t.add(orb(0.062, 10, 8), 0x8d5a3a, { p: [0.125, 1.045, 0.02], finish: "wood" });
  t.add(blade({ length: 0.62, width: 0.2, thick: 0.03, bend: 0.35, belly: 0.5 }), leafTint(0.62), { p: [0.05, 0.82, 0.02], r: [0.25, 0.25, -1.05] });
};

const banana: Sculptor = (t) => {
  const arc = (u: number, r = 1): Vec3 => {
    const a = lerp(-2.7, -0.42, u);
    return [Math.cos(a) * r, Math.sin(a) * r * 1.02, 0];
  };
  const c = new Clay(0xfcc63c, 0.08)
    .rope([arc(0), arc(0.12), arc(0.3), arc(0.5), arc(0.7), arc(0.88)], [0.1, 0.19, 0.245, 0.25, 0.235, 0.13], {}, 12)
    .limb(arc(0.86), arc(1.02, 1.06), 0.13, 0.07, { k: 0.12 })
    .paint((p, _n, base) => {
      const a = Math.atan2(p.y / 1.02, p.x);
      base.lerp(col(0xeda02c), 0.45 * smooth(0.98, 0.78, Math.hypot(p.x, p.y / 1.02)));
      base.lerp(col(0xc9b94c), 0.6 * smooth(-0.8, -0.55, a));
    });
  t.clay(c, 0.075, "paint");
  const [x0, y0] = arc(-0.028);
  const [x1, y1] = arc(1.04, 1.066);
  t.add(orb(1, 14, 9), 0x5f3d26, { p: [x0, y0, 0], s: [0.075, 0.062, 0.075], r: [0, 0, 0.5] });
  t.add(orb(1, 12, 8), 0x7a5a30, { p: [x1, y1, 0], s: [0.068, 0.04, 0.068], r: [0, 0, -0.1] });
};

const orange: Sculptor = (t) => {
  t.add(
    globe((d) => {
      const pits = 0.006 * Math.sin(d.x * 31 + d.y * 7) * Math.sin(d.y * 29 + d.z * 5) * Math.sin(d.z * 33);
      const top = Math.exp(-((Math.hypot(d.x, d.z) / 0.22) ** 2)) * (d.y > 0 ? 0.09 : 0);
      return new THREE.Vector3(d.x, d.y * 0.93, d.z).multiplyScalar(0.9 + pits - top);
    }, 40, 28),
    (p) => col(0xef8a2c).lerp(col(0xf6ab45), smooth(-0.4, 0.8, p.y)),
    { finish: "paint" },
  );
  for (let i = 0; i < 5; i++) t.add(blade({ length: 0.2, width: 0.07, thick: 0.022, bend: -0.4, nu: 3, nv: 6 }), 0x6d9446, { p: [0, 0.765, 0], r: [1.32, 0, 0], spin: (i / 5) * TAU });
  t.add(rod(0.05, 0.045, 0.14, 12), 0x7f6a3a, { p: [0, 0.83, 0] });
  t.add(blade({ length: 0.66, width: 0.22, thick: 0.03, bend: 0.4 }), leafTint(0.66), { p: [0.02, 0.82, 0], r: [0.3, 0.35, -1.12] });
};

const mango: Sculptor = (t) => {
  const c = new Clay(0xf0a93a, 0.3)
    .ball([0, 0.66, 0], [0.62, 0.62, 0.5])
    .ball([0.3, 0.42, 0], [0.42, 0.36, 0.38])
    .paint((p, _n, base) => {
      base.lerp(col(0xdf5a3c), 0.85 * smooth(0.3, 0.95, p.y * 0.7 - p.x * 0.55));
      base.lerp(col(0x9fb350), 0.5 * smooth(0.35, 0.8, p.x) * (1 - smooth(0.2, 0.6, p.y)));
    });
  t.clay(c, 0.062, "paint");
  t.add(rope([[-0.08, 1.2, 0], [-0.07, 1.4, 0], [0, 1.5, 0]], 0.045, 8, 8), WOOD);
  t.add(blade({ length: 0.72, width: 0.17, thick: 0.03, bend: 0.4 }), leafTint(0.72), { p: [-0.06, 1.34, 0], r: [0.3, 0.3, -1.25] });
};

const strawberry: Sculptor = (t) => {
  const c = new Clay(0xdb3c34, 0.3).ball([0, 0.86, 0], [0.56, 0.42, 0.52]).ball([0, 0.36, 0], [0.24, 0.34, 0.23], { k: 0.5 });
  t.clay(c, 0.062, "paint");
  for (let i = 0; i < 34; i++) {
    const y = lerp(0.14, 1.12, (i + 0.5) / 34);
    const a = i * 2.39996;
    const h = c.hit([Math.sin(a) * 2, y, Math.cos(a) * 2], [-Math.sin(a), 0, -Math.cos(a)]);
    t.add(orb(1, 6, 4), 0xf6cf74, { p: [h.point.x, h.point.y, h.point.z], r: [0, a, 0], s: [0.022, 0.038, 0.016], finish: "paint" });
  }
  for (let i = 0; i < 7; i++) t.add(blade({ length: 0.46, width: 0.12, thick: 0.028, bend: -0.55, nu: 4, nv: 9 }), leafTint(0.46), { p: [0, 1.23, 0], r: [1.25, 0, 0], spin: (i / 7) * TAU + 0.2 });
  t.add(rope([[0, 1.22, 0], [0.03, 1.4, 0], [0.12, 1.5, 0]], 0.042, 8, 8), 0x7ba650);
};

const grapes: Sculptor = (t) => {
  const spots: Vec3[] = [];
  for (const [y, R, n, o] of [[1.22, 0.36, 6, 0], [0.98, 0.42, 7, 0.4], [0.72, 0.34, 6, 0.1], [0.48, 0.22, 4, 0.5], [0.24, 0.08, 2, 0.2]] as const) for (let i = 0; i < n; i++) spots.push([Math.sin((i / n) * TAU + o) * R, y, Math.cos((i / n) * TAU + o) * R]);
  spots.push([0, 1.36, 0.05], [0, 0.08, 0]);
  const r = seeded(5);
  for (const p of spots) {
    const m = r();
    t.add(orb(0.19 + 0.015 * m, 12, 8), (q) => col(m > 0.5 ? 0x7c4f92 : 0x6b4386).lerp(col(0xa97fb8), smooth(0.02, 0.2, q.y) * 0.6), { p, finish: "paint" });
  }
  t.add(rope([[0, 1.4, 0], [0.02, 1.62, 0], [0.12, 1.76, 0]], 0.045, 8, 8), WOOD);
  t.add(blade({ length: 0.56, width: 0.3, thick: 0.03, bend: 0.4, belly: 0.4 }), leafTint(0.56), { p: [0.04, 1.6, 0.02], r: [0.7, 0.4, -1.1] });
};

const watermelon: Sculptor = (t) => {
  // Miếng dưa: ba lớp vỏ, cùi, ruột lồng nhau, mỗi lớp là một tấm bo cạnh riêng nên ranh giới sắc và sạch.
  const half = (R: number) => {
    const s = new THREE.Shape();
    s.moveTo(-R, 0);
    s.absarc(0, 0, R, Math.PI, TAU, false);
    s.closePath();
    return s;
  };
  t.add(slab(half(1), 0.36, 0.05, 22), 0x4f8247, { p: [0, 1, 0], finish: "paint" });
  t.add(slab(half(0.93), 0.385, 0.04, 22), 0xe9efc0, { p: [0, 1.004, 0], finish: "paint" });
  t.add(slab(half(0.86), 0.41, 0.04, 22), (p) => col(0xe04a40).lerp(col(0xef7a62), smooth(0.45, 0.86, Math.hypot(p.x, p.y))), { p: [0, 1.012, 0], finish: "paint" });
  for (const s of [-1, 1]) for (const [x, y] of [[-0.5, -0.18], [-0.2, -0.28], [0.18, -0.2], [0.5, -0.24], [-0.34, -0.52], [0, -0.58], [0.34, -0.5]] as const) t.add(orb(1, 10, 8), 0x3a2420, { p: [x, 1 + y, s * 0.2], r: [0, 0, x * 0.6], s: [0.035, 0.06, 0.022], finish: "gloss" });
};

const carrot: Sculptor = (t) => {
  const ringTint = (p: THREE.Vector3) => col(0xe9782e).lerp(col(0xf49a48), 0.5 + 0.5 * Math.sin(p.y * 3)).lerp(col(0xc55a20), 0.7 * (1 - smooth(0, 0.028, Math.abs(((p.y * 5.3 + 0.35 * Math.sin(Math.atan2(p.z, p.x) + p.y * 9)) % 1) - 0.5) / 5.3)));
  const tilt = -1.02;
  const profile: [number, number][] = [[0.001, 0], [0.045, 0.02], [0.1, 0.22], [0.2, 0.62], [0.29, 1.05], [0.345, 1.4], [0.33, 1.56], [0.22, 1.66], [0.001, 1.68]];
  t.add(turned(profile, 30, false, 6), ringTint, { r: [0, 0, tilt], p: [-0.8, 0.12, 0], finish: "paint" });
  const top = new THREE.Vector3(0, 1.62, 0).applyEuler(new THREE.Euler(0, 0, tilt)).add(new THREE.Vector3(-0.8, 0.12, 0));
  for (const [a, b, L] of [[-0.35, 0, 0.74], [0.35, 0.2, 0.7], [0, -0.45, 0.72], [0, 0.42, 0.78], [-0.1, 0, 0.94], [0.62, -0.2, 0.52]] as const) t.add(blade({ length: L, width: 0.1, thick: 0.045, bend: 0.25, belly: 0.62, nu: 6, nv: 9 }), leafTint(L, 0x5d8f42, 0x93bd5c), { p: [top.x, top.y, top.z], r: [b, 0, tilt + 0.35 + a] });
};

const corn: Sculptor = (t) => {
  t.add(turned([[0.001, 0.1], [0.24, 0.14], [0.3, 0.5], [0.29, 1.0], [0.2, 1.42], [0.001, 1.6]], 20), 0xdd9f2c);
  for (let row = 0; row < 12; row++) {
    const y = 0.36 + row * 0.1;
    const R = 0.31 * Math.sqrt(Math.max(0.05, 1 - ((y - 0.55) / 1.06) ** 2));
    for (let i = 0; i < 12; i++) {
      const a = ((i + (row % 2) * 0.5) / 12) * TAU;
      if (Math.cos(a) < -0.15) continue; // khuất sau bẹ lá
      t.add(orb(1, 5, 3), 0xf4c53e, { p: [Math.sin(a) * R, y, Math.cos(a) * R], r: [0, a, 0], s: [(0.086 * R) / 0.31 + 0.004, 0.06, 0.05], finish: "paint" });
    }
  }
  for (const [a, L, w] of [[0.95, 1.12, 0.3], [-0.95, 1.05, 0.3], [2.5, 1.0, 0.32], [-2.5, 1.05, 0.32]] as const) t.add(blade({ length: L, width: w, thick: 0.035, bend: -0.2, cup: 0.75, belly: 0.42 }), leafTint(L), { p: [Math.sin(a) * 0.12, 0.02, Math.cos(a) * 0.12], r: [0.1, 0, 0], spin: a });
};

const bread: Sculptor = (t) => {
  const c = new Clay(0xcf8743, 0.12)
    .limb([-0.62, 0.32, 0], [0.62, 0.32, 0], 0.33, 0.33)
    .flatten(0, 0.1)
    .paint((_p, n, base) => {
      base.lerp(col(0xe9b878), 1 - smooth(-0.1, 0.55, n.y));
    });
  t.clay(c, 0.075);
  // Vết rạch lộ ruột trắng.
  for (const x of [-0.51, -0.17, 0.17, 0.51]) t.plate(c, [x, 3, 0.04], [0, -1, 0], 0.062, 0.25, 0xfbe8c2, -0.5, 0.026);
};

const cookie: Sculptor = (t) => {
  const c = new Clay(0xd59a58, 0.08).ball([0, 0.72, 0], [0.78, 0.78, 0.2]).paint((p, _n, base) => {
    base.lerp(col(0xb87a3e), smooth(0.5, 0.78, Math.hypot(p.x, p.y - 0.72)));
    base.lerp(col(0xe9b878), 0.4 * smooth(0.2, 0.9, Math.sin(p.x * 9 + 1) * Math.sin(p.y * 8)));
  });
  t.clay(c, 0.062);
  const chips: [number, number, number][] = [[-0.34, 0.98, 0.1], [0.16, 1.14, 0.085], [0.42, 0.8, 0.1], [0.02, 0.72, 0.11], [-0.42, 0.56, 0.085], [-0.08, 0.36, 0.095], [0.36, 0.42, 0.085]];
  chips.forEach(([x, y, r], i) => {
    for (const s of [-1, 1]) {
      const h = c.hit([x * s, y, s * 2], [0, 0, -s]);
      t.add(orb(1, 12, 8), 0x55301f, { p: [h.point.x, h.point.y, h.point.z], r: [0, 0, i], s: [r, r * 0.8, r * 0.5], finish: "paint" });
    }
  });
};

const candy: Sculptor = (t) => {
  const N = 6;
  const C1 = 0xe8604a;
  for (let i = 0; i < N * 2; i++) {
    // Mỗi sọc là một múi cầu riêng: ranh giới màu là cạnh hình học, không răng cưa.
    const g = new THREE.SphereGeometry(0.46, 5, 18, (i / (N * 2)) * TAU, TAU / (N * 2));
    t.add(g, i % 2 ? 0xfff3df : C1, { p: [0, 0.46, 0], r: [0.5, 0, Math.PI / 2 - 0.0], finish: "gloss" });
  }
  for (const s of [-1, 1]) {
    t.add(rod(0.09, 0.09, 0.14, 14), 0xf0b23c, { p: [s * 0.5, 0.46, 0], r: [0, 0, Math.PI / 2], finish: "paint" });
    const fan = globe((d) => {
      const lon = Math.atan2(d.z, d.x);
      const q = Math.hypot(d.x, d.z);
      const R = 0.34 * (1 + 0.1 * Math.cos(lon * 9));
      return new THREE.Vector3(d.x * R, 0.26 * q * q + (d.y > 0 ? 0.02 : -0.02) + 0.05 * Math.cos(lon * 9) * q, d.z * R);
    }, 54, 14);
    t.add(fan, (p) => col(0xf6b9a4).lerp(col(C1), smooth(0.12, 0.34, Math.hypot(p.x, p.z))), { p: [s * 0.54, 0.46, 0], r: [0, 0, -s * (Math.PI / 2)], finish: "paint" });
  }
};

const cake: Sculptor = (t) => {
  t.add(turned([[0.001, 0], [0.5, 0], [0.55, 0.03], [0.3, 0.1], [0.3, 0.16], [0.92, 0.22], [1.0, 0.25], [1.0, 0.29], [0.94, 0.3], [0.001, 0.3]], 36, true), 0xd9a066, { finish: "wood" });
  t.add(turned([[0.001, 0.3], [0.74, 0.3], [0.78, 0.34], [0.78, 0.82], [0.74, 0.86], [0.001, 0.86]], 36, true), 0xf0c98e);
  t.add(donut(0.775, 0.045, 44, 10), 0xe8604a, { p: [0, 0.57, 0], r: [Math.PI / 2, 0, 0], finish: "paint" });
  // Kem phủ chảy giọt.
  t.add(
    globe((d) => {
      const lon = Math.atan2(d.z, d.x);
      const drip = 0.1 + 0.13 * Math.pow(0.5 + 0.5 * Math.cos(lon * 9 + 0.7 * Math.sin(lon * 3)), 1.6);
      const s = Math.hypot(d.x, d.z);
      const R = 0.835 * Math.pow(s, 0.42);
      return new THREE.Vector3((d.x / (s || 1)) * R, d.y > 0 ? 0.86 + 0.1 * Math.pow(d.y, 0.5) : 0.86 + drip * 1.35 * Math.max(-1, d.y * 1.6) * (s > 0.5 ? 1 : 0.6), (d.z / (s || 1)) * R);
    }, 45, 12),
    0xfff1dd,
    { finish: "paint" },
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.26;
    t.add(turned([[0.13, 0], [0.13, 0.04], [0.085, 0.1], [0.001, 0.17]], 12, true), 0xfffaf0, { p: [Math.sin(a) * 0.58, 0.93, Math.cos(a) * 0.58], finish: "paint" });
    t.add(orb(1, 12, 8), 0xd93b34, { p: [Math.sin(a) * 0.58, 1.1, Math.cos(a) * 0.58], s: [0.085, 0.095, 0.085], finish: "gloss" });
  }
  t.add(rod(0.05, 0.05, 0.42, 14), 0x6da6bd, { p: [0, 1.14, 0], finish: "paint" });
  for (const y of [1.05, 1.17, 1.29]) t.add(donut(0.05, 0.014, 16, 6), 0xfff3df, { p: [0, y, 0], r: [Math.PI / 2 + 0.35, 0, 0] });
  t.add(turned([[0.001, 0], [0.055, 0.05], [0.05, 0.11], [0.02, 0.19], [0.001, 0.23]], 14), 0xffc24a, { p: [0, 1.38, 0], finish: "glint" });
};

/* ------------------------------ cây cỏ ------------------------------ */

const tree: Sculptor = (t) => {
  t.clay(
    new Clay(0x8a5a38, 0.12)
      .limb([0, 0.1, 0], [0, 1.0, 0], 0.16, 0.12)
      .limb([0.05, 0.7, 0], [0.4, 1.12, 0.05], 0.08, 0.06)
      .limb([0.1, 0.06, 0.1], [0.27, 0.03, 0.24], 0.09, 0.05)
      .limb([-0.1, 0.06, 0.08], [-0.28, 0.03, 0.18], 0.09, 0.05)
      .limb([0, 0.06, -0.1], [0.05, 0.03, -0.28], 0.09, 0.05)
      .flatten(0, 0.03),
    0.07,
    "wood",
  );
  const c = new Clay(0x6d9a47, 0.2)
    .ball([0, 1.72, 0], [0.62, 0.6, 0.58])
    .ball([0.52, 1.46, 0.06], 0.42)
    .ball([-0.52, 1.44, 0.08], 0.43)
    .ball([0.06, 1.42, 0.42], 0.38)
    .ball([0.3, 2.02, -0.02], 0.38)
    .ball([-0.3, 1.98, 0.04], 0.4)
    .ball([0, 1.46, -0.4], 0.4)
    .paint((p, n, base) => {
      base.lerp(col(0xa6c265), smooth(-0.1, 1, n.y * 0.75 + (p.y - 1.7) * 0.5));
      base.lerp(col(0x456f38), 0.75 * smooth(0.1, 1, -n.y));
    });
  t.clay(c, 0.094);
  for (const [x, y] of [[-0.42, 1.62], [0.24, 1.42], [0.5, 1.72], [-0.1, 2.02], [-0.62, 1.3]] as const) {
    const h = c.hit([x, y, 3], FRONT);
    t.add(orb(0.085, 14, 10), 0xe0483a, { p: [h.point.x, h.point.y, h.point.z + 0.025], finish: "gloss" });
  }
};

/** Mô đất nhỏ cho cây đứng. */
const mound = (t: Toy, r: number, h: number) => {
  t.add(
    globe((d) => new THREE.Vector3(d.x * r * (1 + 0.05 * Math.sin(Math.atan2(d.z, d.x) * 5)), Math.max(0, d.y) ** 0.9 * h * (1 + 0.08 * Math.sin(d.x * 13) * Math.sin(d.z * 11)), d.z * r), 34, 18),
    (p) => col(0x5a3a2a).lerp(col(0x7d5439), smooth(0.2, 1, p.y / h) * (0.6 + 0.4 * Math.sin(p.x * 31) * Math.sin(p.z * 27))),
    { finish: "matte" },
  );
};

const sprout: Sculptor = (t) => {
  mound(t, 0.56, 0.24);
  t.add(rope([[0, 0.12, 0], [0.05, 0.45, 0.02], [0, 0.86, 0]], 0.055, 14, 10), 0x9cc65a);
  for (const s of [-1, 1]) t.add(blade({ length: 0.72, width: 0.23, thick: 0.035, bend: 0.5, cup: 0.35 }), leafTint(0.72, 0x6da046, 0xa5cc62), { p: [0, 0.83, 0], r: [0.34, 0, -s * 1.02] });
  t.add(blade({ length: 0.26, width: 0.07, thick: 0.04, nu: 6, nv: 7 }), 0xc3dc80, { p: [0, 0.84, 0.02] });
};

const seed: Sculptor = (t) => {
  const c = new Clay(0xa8683c, 0.2)
    .ball([-0.2, 0.42, 0], [0.42, 0.4, 0.3])
    .ball([0.3, 0.36, 0], [0.36, 0.33, 0.27])
    .carve([0.06, 0.96, 0], [0.24, 0.27, 0.4], { k: 0.16 })
    .paint((p, n, base) => {
      base.lerp(col(0xc98a55), 0.7 * smooth(0, 1, n.y));
      base.lerp(col(0x7f4a2a), 0.5 * smooth(0.55, 1, Math.sin(p.x * 13 + p.y * 7)));
    });
  t.clay(c, 0.05, "paint");
  t.patch(c, [0.07, 3, 0], [0, -1, 0], 0.13, 0.07, 0xf6e4bd, 0.4);
};

const leaf: Sculptor = (t) => {
  const L = 1.5;
  const W = 0.52;
  const bend = 0.12;
  const cup = 0.12;
  t.add(blade({ length: L, width: W, thick: 0.05, bend, cup, belly: 0.4, nu: 12, nv: 24 }), (p) => col(0x568a40).lerp(col(0x97bd58), smooth(0.05, 1, p.y / L)), { p: [0, 0.34, 0], finish: "paint" });
  const on = (x: number, v: number): Vec3 => [x, 0.34 + v * L, 0.047 - bend * v * v * L + (cup * x * x) / W - 0.05 * (x / 0.5) ** 2];
  t.add(rope([[0, 0.05, 0], [0.02, 0.2, 0.02], ...[0.04, 0.3, 0.6, 0.94].map((v) => on(0, v))], 0.026, 22, 7), 0xd3e39c);
  for (const s of [-1, 1]) for (const [v, w] of [[0.12, 0.3], [0.27, 0.36], [0.43, 0.32], [0.59, 0.23]] as const) t.add(rope([on(0, v), on(s * w * 0.55, v + 0.085), on(s * w, v + 0.2)], 0.0125, 7, 5), 0xc0d683);
  t.foot(0.3, 0.3, 0.045);
};

interface Bloom {
  petals: number;
  length: number;
  width: number;
  color: number;
  inner: number;
  heart: number;
  heartR: number;
  pollen: number;
  height: number;
  double?: boolean;
}

function bloom(t: Toy, o: Bloom): void {
  mound(t, 0.42, 0.17);
  t.add(rope([[0, 0.1, -0.02], [0.05, o.height * 0.45, -0.03], [0, o.height, -0.05]], 0.05, 18, 9), 0x7ba650);
  for (const s of [-1, 1]) t.add(blade({ length: 0.56, width: 0.16, thick: 0.03, bend: 0.5, cup: 0.3 }), leafTint(0.56), { p: [0.03, o.height * (s > 0 ? 0.42 : 0.3), -0.02], r: [0.3, 0, -s * 0.95] });
  const petalTint = (p: THREE.Vector3) => col(o.inner).lerp(col(o.color), smooth(0.1, 0.62, p.y / o.length));
  for (let ring = o.double ? 1 : 0; ring >= 0; ring--)
    for (let i = 0; i < o.petals; i++) {
      const a = ((i + ring * 0.5) / o.petals) * TAU;
      const g = blade({ length: o.length * (ring ? 1.1 : 1), width: o.width, thick: 0.045, bend: ring ? 0.16 : -0.06, cup: 0.28, belly: 0.64, tip: 0.55, nu: o.double ? 3 : 5, nv: o.double ? 9 : 10 });
      t.add(g, petalTint, { p: [Math.sin(a) * o.heartR * 0.55, o.height + Math.cos(a) * o.heartR * 0.55, ring ? -0.05 : 0], r: [0, 0, -a], finish: "paint" });
    }
  t.add(
    globe((d) => new THREE.Vector3(d.x * o.heartR, d.y * o.heartR, d.z * o.heartR * 0.5), 22, 10),
    o.heart,
    { p: [0, o.height, 0.04] },
  );
  // Nhuỵ xếp xoắn ốc như hoa thật.
  for (let i = 0; i < 24; i++) {
    const q = Math.sqrt((i + 0.6) / 24) * 0.86;
    const a = i * 2.39996;
    t.add(orb(o.heartR * 0.1, 5, 3), o.pollen, { p: [Math.cos(a) * q * o.heartR, o.height + Math.sin(a) * q * o.heartR, 0.04 + 0.5 * o.heartR * Math.sqrt(1 - q * q)] });
  }
}

const flower: Sculptor = (t) => bloom(t, { petals: 6, length: 0.42, width: 0.205, color: 0xea6d5e, inner: 0xf9c3a8, heart: 0xf0b23c, heartR: 0.2, pollen: 0xffd98a, height: 1.24 });
const sunflower: Sculptor = (t) => bloom(t, { petals: 11, length: 0.4, width: 0.132, color: 0xf6bd3a, inner: 0xe58f2a, heart: 0x6b4029, heartR: 0.31, pollen: 0xa8683c, height: 1.32, double: true });

const plant: Sculptor = (t) => {
  t.add(turned([[0.001, 0], [0.34, 0], [0.38, 0.04], [0.48, 0.56], [0.55, 0.57], [0.57, 0.6], [0.57, 0.72], [0.54, 0.75], [0.49, 0.74], [0.48, 0.66], [0.001, 0.66]], 36, true), 0xc96f4a, { finish: "clay" });
  t.add(globe((d) => new THREE.Vector3(d.x * 0.47, 0.66 + Math.max(0, d.y) * 0.07, d.z * 0.47), 24, 10), 0x4a3024, { finish: "matte" });
  t.add(rope([[0, 0.68, 0], [0.03, 1.1, 0], [0, 1.6, 0]], 0.045, 14, 8), 0x7ba650);
  for (const [y, a, L, z] of [[1.58, 0.2, 0.55, 0.45], [1.5, 2.3, 0.62, 0.8], [1.48, -2.0, 0.62, 0.8], [1.2, 1.1, 0.66, 1.05], [1.16, -1.1, 0.66, 1.05], [0.98, 0.1, 0.5, 1.15], [1.0, 3.1, 0.6, 1.0]] as const) t.add(blade({ length: L, width: L * 0.33, thick: 0.03, bend: -0.4, cup: 0.3 }), leafTint(L), { p: [0.02, y, 0], r: [z, 0, 0], spin: a });
};

const grass: Sculptor = (t) => {
  mound(t, 0.6, 0.15);
  const r = seeded(11);
  for (let i = 0; i < 17; i++) {
    const a = i * 2.39996;
    const q = 0.36 * Math.sqrt((i + 0.5) / 17);
    const L = 0.62 + 0.42 * r() * (1 - q);
    t.add(blade({ length: L, width: 0.062, thick: 0.026, bend: -0.3 - 0.35 * r(), cup: 0.3, belly: 0.3, nu: 4, nv: 8 }), leafTint(L, 0x55843f, r() > 0.5 ? 0xa9c766 : 0x8fb756), { p: [Math.sin(a) * q, 0.09, Math.cos(a) * q], r: [0.1 + q * 0.9, 0, 0], spin: a + (r() - 0.5) });
  }
  for (const [x, z, h] of [[0.2, 0.22, 0.62], [-0.26, 0.12, 0.74]] as const) {
    t.add(rope([[x, 0.08, z], [x * 1.1, h, z + 0.04]], 0.015, 5, 6), 0x7ba650);
    for (let k = 0; k < 5; k++) t.add(orb(1, 9, 7), 0xfff3df, { p: [x * 1.1 + Math.sin(k * 1.2566) * 0.062, h + Math.cos(k * 1.2566) * 0.062, z + 0.05], s: [0.045, 0.045, 0.024] });
    t.add(orb(0.04, 10, 8), 0xf0b23c, { p: [x * 1.1, h, z + 0.07] });
  }
};

const mushroom: Sculptor = (t) => {
  t.clay(new Clay(0xf8ead0, 0.15).limb([0, 0.2, 0], [0.02, 0.8, 0], 0.27, 0.19).flatten(0, 0.06), 0.06);
  const cap = new Clay(0xd8453a, 0.08).ball([0, 0.82, 0], [0.72, 0.6, 0.7]).carve([0, 0.42, 0], [0.9, 0.42, 0.9], { k: 0.12 }).paint((p, n, base) => {
    base.lerp(col(0xf6dcb8), smooth(0.2, 0.7, -n.y) * (1 - smooth(0.86, 0.92, p.y)));
  });
  t.clay(cap, 0.066, "paint");
  for (const [x, y, r] of [[0, 1.16, 0.12], [-0.36, 1.04, 0.09], [0.36, 1.08, 0.085], [0.18, 1.36, 0.06], [-0.2, 1.33, 0.07], [0.54, 0.92, 0.05]] as const) {
    const h = cap.hit([x, y, 3], FRONT);
    const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), h.normal));
    t.add(orb(1, 14, 8), 0xfff6e6, { p: [h.point.x, h.point.y, h.point.z], r: [q.x, q.y, q.z], s: [r, r, r * 0.3], finish: "paint" });
  }
};

const cactus: Sculptor = (t) => {
  t.add(turned([[0.001, 0], [0.3, 0], [0.34, 0.04], [0.42, 0.44], [0.48, 0.45], [0.5, 0.48], [0.5, 0.58], [0.47, 0.61], [0.42, 0.6], [0.41, 0.54], [0.001, 0.54]], 34, true), 0xc96f4a);
  const c = new Clay(0x6f9c58, 0.1)
    .limb([0, 0.56, 0], [0, 1.4, 0], 0.27, 0.25)
    .rope([[0.2, 0.92, 0], [0.5, 0.94, 0], [0.54, 1.24, 0]], [0.12, 0.125, 0.115], {}, 7)
    .rope([[-0.2, 1.08, 0], [-0.47, 1.1, 0], [-0.5, 1.4, 0]], [0.11, 0.115, 0.105], {}, 7)
    .paint((p, _n, base) => {
      if (Math.abs(p.x) < 0.3) base.lerp(col(0xa3c47c), 0.6 * smooth(0.6, 1, Math.cos(Math.atan2(p.x, p.z) * 9)));
    });
  t.clay(c, 0.058);
  for (let i = 0; i < 5; i++) t.add(blade({ length: 0.19, width: 0.075, thick: 0.03, bend: 0.3, nu: 5, nv: 6 }), 0xf08a78, { p: [0, 1.62, 0], r: [0.9, 0, 0], spin: (i / 5) * TAU, finish: "paint" });
  t.add(orb(0.06, 12, 8), 0xf0b23c, { p: [0, 1.67, 0] });
  t.face(c, { at: [0, 1.22, 3], gap: 0.1, eye: 0.042, smile: 0.05, smileY: 1.1, cheeks: 0.045, cheekY: 1.13, cheekGap: 0.16 });
};

const wood: Sculptor = (t) => {
  const log = (x: number, y: number, z: number) => {
    t.add(turned([[0.001, -0.8], [0.2, -0.8], [0.225, -0.775], [0.225, 0.775], [0.2, 0.8], [0.001, 0.8]], 24, true), (p) => (Math.abs(p.y) > 0.77 && Math.hypot(p.x, p.z) < 0.21 ? col(0xe8bd85) : col(0x8a5a38).lerp(col(0x6b4029), 0.5 + 0.5 * Math.sin(Math.atan2(p.z, p.x) * 6))), { p: [x, y, z], r: [0, 0, Math.PI / 2], finish: "wood" });
    for (const s of [-1, 1]) for (const r of [0.07, 0.14]) t.add(donut(r, 0.009, 22, 5), 0xb98450, { p: [x + s * 0.8, y, z], r: [0, Math.PI / 2, 0] });
  };
  log(0, 0.225, 0.24);
  log(0.05, 0.225, -0.24);
  log(-0.04, 0.625, 0);
};

export const GARDEN: Record<string, Sculptor> = {
  apple, banana, orange, mango, strawberry, grapes, watermelon, carrot, corn, bread, cookie, candy, cake, tree, sprout, seed, leaf, flower, sunflower, plant, grass, mushroom, cactus, wood,
};
