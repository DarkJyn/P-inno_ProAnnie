/**
 * Cây trong vườn lớn lên liên tục: hạt nứt → rễ đâm xuống → thân nhú lên → lá mở → hoa → hoa thành quả → lá vàng rụng.
 * Hạt và rễ nằm nổi trên vách đất cắt nên bé thấy phần dưới mặt đất.
 */
import * as THREE from "three";
import { Parts, V, clamp, craft, mix, rng, sph, ss } from "../kit";
import { propParts } from "../props";
import { blade } from "../props/shapes";
import { airy, airyToy, Swarm, type Air, type Slices } from "./nature-air";

export interface Plant {
  group: THREE.Group;
  /** Chỗ của từng bộ phận, để đặt vùng chạm và cho Annie nhìn. */
  at: Record<"seed" | "root" | "plant" | "flower" | "fruit", THREE.Vector3>;
  /** bears: cây này có ra hoa kết quả trong câu chuyện không (lá rụng thẳng từ cây xanh thì không). */
  update(stage: number, t: number, wind: number, bears: boolean): void;
}

/** Ống thon mọc dần: đỉnh lưới trước điểm mọc co về tâm ống, không cắt cụt. */
function growTube(points: THREE.Vector3[], r0: number, r1: number, from: number, to: number, along: number, around: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const g = new THREE.TubeGeometry(curve, along, 1, around, false);
  const p = g.attributes.position as THREE.BufferAttribute;
  const n = g.attributes.normal as THREE.BufferAttribute;
  // uv = [mốc mọc, bán kính]; vị trí = tâm ống
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const c = V();
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / (around + 1)) / along;
    curve.getPointAt(u, c);
    p.setXYZ(i, c.x, c.y, c.z);
    uv.setXY(i, mix(from, to, u), mix(r0, r1, u) * (1 - 0.96 * ss(0.94, 1, u)));
    void n;
  }
  return g;
}

export function* makePlant(air: Air, ground: number, wallZ: number): Slices<Plant> {
  const group = new THREE.Group();
  const seedAt = V(0, ground - 0.56, wallZ + 0.04);
  const foot = V(0.02, ground + 0.02, wallZ - 0.14);
  const H = 1.95;

  const grown = { value: 0 };
  const growing = (key: string, extraVertex = "") => ({
    key,
    uniforms: { uGrown: grown },
    vertexHead: "uniform float uGrown;",
    vertex: `transformed += normal * uv.y * smoothstep(0., .16, uGrown - uv.x);${extraVertex}`,
  });

  // rễ: rễ cái và rễ con toả trên vách đất
  const root = new Parts();
  const wall = wallZ + 0.035;
  const S = seedAt;
  const rootColor = 0xf0dcb4;
  root.add(growTube([V(S.x, S.y - 0.05, wall), V(S.x - 0.04, S.y - 0.22, wall + 0.02), V(S.x + 0.04, S.y - 0.44, wall), V(S.x - 0.01, S.y - 0.68, wall)], 0.062, 0.016, 0.05, 1, 28, 10), rootColor);
  const side: [number, number, number, number, number][] = [[-1, 0.12, 0.66, 0.2, 0.5], [1, 0.16, 0.7, 0.2, 0.6], [-1, 0.27, 1.0, 0.28, 1.1], [1, 0.31, 0.95, 0.3, 1.2], [-1, 0.44, 0.5, 0.2, 1.5], [1, 0.48, 0.55, 0.16, 1.6]];
  for (const [d, y, w, drop, from] of side) {
    const y0 = S.y - y;
    root.add(growTube([V(S.x, y0, wall), V(S.x + d * w * 0.35, y0 - drop * 0.2, wall + 0.015), V(S.x + d * w * 0.72, y0 - drop * 0.66, wall), V(S.x + d * w, y0 - drop, wall - 0.01)], 0.04, 0.012, from, from + 0.8, 18, 8), rootColor);
  }
  const rootMat = airy(craft({ rough: 0.8, grain: 0.12, bump: 0, rim: 0.25 }), air, { bare: true, extra: growing("root") });
  root.mesh(rootMat, group, false, true);
  yield;

  // thân: từ hạt đi lên, chui khỏi mặt cỏ rồi vươn cao
  const above = new THREE.Group();
  above.position.copy(foot);
  group.add(above);
  const stemGrown = { value: 0 };
  const stemMat = airy(craft({ rough: 0.72, grain: 0.14, bump: 0.002, rim: 0.25 }), air, {
    extra: { key: "stem", uniforms: { uGrown: stemGrown }, vertexHead: "uniform float uGrown;", vertex: "transformed += normal * uv.y * smoothstep(0., .1, uGrown - uv.x);" },
  });
  const green = new THREE.Color(0x79a646);
  const pale = new THREE.Color(0xd9dfa0);
  const low = new Parts().add(growTube([V(S.x, S.y + 0.06, wall), V(S.x + 0.03, S.y + 0.3, wall + 0.02), V(foot.x, foot.y - 0.08, wallZ - 0.02), V(foot.x, foot.y + 0.1, foot.z)], 0.075, 0.075, 0, 0.12, 14, 12), 0xffffff);
  const lowMesh = low.mesh(stemMat, group, false, true);
  tintByHeight(lowMesh.geometry, pale, green, S.y, foot.y);
  const stemPath = [V(0, 0, 0), V(0.05, H * 0.2, 0.02), V(-0.05, H * 0.45, 0.03), V(0.05, H * 0.72, 0), V(0, H, 0)];
  const stemCurve = new THREE.CatmullRomCurve3(stemPath, false, "centripetal");
  const stem = new Parts().add(growTube(stemPath, 0.085, 0.05, 0.1, 1, 36, 14), 0x7fae4b);
  // cành mang hoa quả
  const twigs: [number, number, number][] = [[0.66, -1, 0.5], [0.76, 1, 0.52], [0.9, 0.12, 0.3]];
  const tips = twigs.map(([u, d, w]) => {
    const a = stemCurve.getPointAt(u);
    const tip = V(a.x + d * w, a.y + 0.2 + 0.18 * (1 - Math.abs(d)), a.z + 0.14);
    stem.add(growTube([a, V(a.x + d * w * 0.5, a.y + 0.16, a.z + 0.06), tip], 0.045, 0.032, u, Math.min(1.02, u + 0.18), 12, 9), 0x7fae4b);
    return tip;
  });
  stem.mesh(stemMat, above, false, true);
  yield;
  // cái bóng: thân dùng shader riêng nên bóng đổ do lá, hoa, quả đảm nhiệm

  // lá: mỗi lá mở khi thân mọc tới chỗ nó
  const leafMat = airy(craft({ rough: 0.62, grain: 0.14, bump: 0.002, rim: 0.3, rimColor: 0xe8ff9a, side: THREE.DoubleSide }), air);
  const vein = new THREE.Color(0xb9d873);
  const face = new THREE.Color(0x6da044);
  const leafGeo = new Parts().add(blade({ length: 1, width: 0.35, thick: 0.03, bend: 0.42, cup: 0.3, belly: 0.4, nu: 6, nv: 16 }), (p) => face.clone().lerp(vein, 0.75 * ss(0.035, 0.0, Math.abs(p.x)) + 0.25 * p.y)).geometry();
  const LEAVES: { u: number; yaw: number; size: number; tilt: number }[] = [
    { u: 0.27, yaw: -1.45, size: 0.69, tilt: 1.16 }, { u: 0.29, yaw: 1.45, size: 0.69, tilt: 1.16 },
    { u: 0.42, yaw: 1.9, size: 1.06, tilt: 1.37 }, { u: 0.5, yaw: -1.2, size: 1.08, tilt: 1.28 }, { u: 0.6, yaw: 1.1, size: 1.03, tilt: 1.28 },
    { u: 0.7, yaw: -2.1, size: 0.95, tilt: 1.16 }, { u: 0.8, yaw: -0.7, size: 0.79, tilt: 1.04 }, { u: 0.9, yaw: 2.3, size: 0.74, tilt: 0.92 }, { u: 0.97, yaw: 0.5, size: 0.61, tilt: 0.61 }, { u: 0.98, yaw: -2.6, size: 0.55, tilt: 0.55 },
  ];
  const leaves = new Swarm(leafGeo, leafMat, LEAVES.length, true);
  leaves.mesh.castShadow = leaves.mesh.receiveShadow = true;
  above.add(leaves.mesh);
  yield;

  // hoa: năm cánh tròn; quả: táo của bộ đồ vật
  const petal = new THREE.Color(0xffc7cf);
  const petalIn = new THREE.Color(0xf47f95);
  const flower = new Parts();
  for (let i = 0; i < 6; i++) flower.add(blade({ length: 0.34, width: 0.14, thick: 0.028, bend: -0.25, cup: 0.6, belly: 0.62, nu: 5, nv: 9 }), (p) => petalIn.clone().lerp(petal, ss(0.05, 0.2, p.y)), { r: [0.35, 0, (i / 6) * Math.PI * 2] });
  flower.add(sph(0.095, 18, 12), 0xf6c23e, { p: [0, 0, 0.05], s: [1, 1, 0.7] });
  const flowers = new Swarm(flower.geometry(), airy(craft({ rough: 0.7, grain: 0.06, bump: 0, rim: 0.35 }), air), 3);
  flowers.mesh.castShadow = true;
  above.add(flowers.mesh);
  yield;
  const apple = propParts("apple", { size: 1, detail: 0.5 })!;
  yield;
  const appleMat = airyToy(air);
  const fruits = new Swarm(apple.geometry.clone(), appleMat, 3);
  fruits.mesh.castShadow = true;
  above.add(fruits.mesh);
  yield;

  // hạt: hai mảnh vỏ, nứt ra khi nảy mầm
  const husk = airy(craft({ rough: 0.5, grain: 0.16, bump: 0.002, freq: 9, rim: 0.4 }), air, { bare: true });
  const shell = new Parts().add(sph(1, 28, 18), (p) => new THREE.Color(0xb8733a).lerp(new THREE.Color(0xe2a765), ss(-0.6, 0.9, p.y + 0.12 * Math.sin(p.x * 9))));
  const seed = new THREE.Group();
  seed.position.copy(seedAt);
  const halves = [-1, 1].map((d) => {
    const m = shell.mesh(husk, undefined, false, true);
    m.userData.side = d;
    seed.add(m);
    return m;
  });
  group.add(seed);

  // mô đất nhỏ nơi thân chui lên
  const crumbs = new Parts();
  const r = rng(12);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    crumbs.add(sph(0.05 + r() * 0.05, 10, 8), i % 2 ? 0x7d5032 : 0x94623f, { p: [Math.cos(a) * (0.13 + r() * 0.07), 0.01, Math.sin(a) * 0.12], s: [1.2, 0.7, 1] });
  }
  const crumbMesh = crumbs.mesh(airy(craft({ rough: 0.95, grain: 0.2 }), air), undefined, false, true);
  crumbMesh.position.copy(foot);
  group.add(crumbMesh);

  const fresh = new THREE.Color(1, 1, 1);
  const autumn = new THREE.Color(2.4, 0.82, 0.3);
  const tint = new THREE.Color();
  const at: Plant["at"] = {
    seed: seedAt.clone(),
    root: V(S.x, S.y - 0.36, wallZ + 0.1),
    plant: foot.clone().add(V(0, 0.9, 0)),
    flower: tips[1]!.clone().add(foot),
    fruit: tips[0]!.clone().add(foot).add(V(0, -0.2, 0)),
  };

  return {
    group,
    at,
    update(stage, t, wind, bears) {
      const sown = clamp(stage + 1);
      const sprout = clamp(stage);
      const grow = clamp(stage - 1);
      const bloom = clamp(stage - 2);
      const fruit = clamp(stage - 3);
      const fall = clamp(stage - 4);
      // rễ đi trước, thân theo sau: đúng thứ tự hạt nảy mầm
      grown.value = 1.05 * ss(0.05, 0.65, sprout) + 1.6 * grow;
      const tall = 0.34 * ss(0.4, 1, sprout) + 0.74 * grow;
      stemGrown.value = tall < 0.001 ? -1 : tall;
      const thick = mix(0.62, 1, grow);
      above.scale.set(thick, mix(0.92, 1, grow), thick);
      crumbMesh.scale.setScalar(Math.max(0.001, ss(0.35, 0.6, sprout)));
      above.rotation.z = -wind * (0.12 + 0.05 * Math.sin(t * 3.1)) + 0.012 * Math.sin(t * 0.9);

      const crack = ss(0, 0.35, sprout);
      const fade = 1 - 0.35 * grow;
      seed.scale.setScalar(Math.max(0.001, sown * fade));
      halves.forEach((m) => {
        const d = m.userData.side as number;
        m.position.x = d * (0.05 + 0.055 * crack);
        m.rotation.z = d * -0.35 * crack - 0.12;
        m.scale.set(0.115 + 0.02 * (1 - crack), 0.2, 0.12);
      });

      leaves.begin();
      LEAVES.forEach((l, i) => {
        const open = ss(l.u - 0.04, l.u + 0.12, tall);
        if (open <= 0) return;
        const c = stemCurve.getPointAt(Math.min(1, l.u));
        const go = clamp(fall * 1.7 - (i % 5) * 0.16);
        const bob = 0.05 * Math.sin(t * 1.4 + i * 1.7) * (1 + 3 * wind);
        tint.copy(fresh).lerp(autumn, ss(0, 0.45, fall * 1.3 - (i % 4) * 0.06));
        const size = l.size * open * mix(0.85, 1, grow);
        if (go <= 0) leaves.put(c.x, c.y, c.z, size, l.tilt + (1 - open) * -0.6 + bob, l.yaw, 0, tint);
        else {
          const down = go * go;
          const x = c.x + (i % 2 ? 1 : -1) * (0.3 + 0.13 * i) * go + 0.28 * Math.sin(go * 8 + i) * (1 - go);
          leaves.put(x, mix(c.y, 0.1, down), mix(c.z, -0.75 + 0.62 * ((i * 0.37) % 1), go), size * mix(1, 0.62, go), mix(l.tilt, 1.62, go), l.yaw + go * 2.2, 0.5 * Math.sin(go * 9 + i) * (1 - go), tint);
        }
      });
      leaves.end();

      flowers.begin();
      fruits.begin();
      tips.forEach((p, i) => {
        const b = +bears * ss(0.1 + i * 0.2, 0.55 + i * 0.2, bloom) * ss(0.75, 0.25, fruit);
        flowers.put(p.x, p.y + 0.03, p.z + 0.03, b * 1.12 * (1 + 0.03 * Math.sin(t * 1.5 + i)), -0.12, (i - 1) * 0.28, 0.1 * Math.sin(t + i));
        const f = +bears * ss(0.3 + i * 0.14, 0.7 + i * 0.14, fruit);
        const s = 0.46 * f;
        fruits.put(p.x, p.y - s * 0.95, p.z + 0.04, s * apple.scale, 0, i * 1.3, 0.05 * Math.sin(t * 1.2 + i));
      });
      flowers.end();
      fruits.end();
    },
  };
}

function tintByHeight(g: THREE.BufferGeometry, a: THREE.Color, b: THREE.Color, y0: number, y1: number): void {
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = g.attributes.color as THREE.BufferAttribute;
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.copy(a).lerp(b, ss(y0, y1, p.getY(i)));
    col.setXYZ(i, c.r, c.g, c.b);
  }
}
