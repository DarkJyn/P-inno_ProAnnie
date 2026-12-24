/** Nước, tuyết, gió, chớp và giọt nước tách màu. Hạt nào cũng có thật trong không gian, chạm đúng mặt đất hay mặt nước. */
import * as THREE from "three";
import { Parts, V, clamp, craft, lathe, mix, rng, sph, ss } from "../kit";
import { roundedPoly, slab } from "../props/shapes";
import { airy, Swarm, type Air } from "./nature-air";
import { RAINBOW } from "./nature-sky";

const TAU = Math.PI * 2;
type Surface = (x: number, z: number) => number;

/** Giọt nước đất nặn: bụng tròn, chóp thon. Tâm ở bụng. */
const dropGeo = (seg = 10, fine = 1) => lathe([[0.0001, -1], [0.62, -0.78], [0.95, -0.2], [0.72, 0.5], [0.3, 1.25], [0.06, 1.85], [0.0001, 1.95]], seg, true, fine);

/** splash: chỗ này là mặt nước (giọt loang thành vòng) hay đất (giọt vỡ bắn lên). */
export function makeRain(air: Air, surface: Surface, splash: (x: number, z: number) => boolean, max = 64) {
  const group = new THREE.Group();
  const wet = airy(craft({ vc: false, color: 0x8fd3ea, rough: 0.18, grain: 0, bump: 0, rim: 0.8, rimColor: 0xe8fbff, env: 1.6 }), air, { bare: true, extra: { key: "drop", light: "outgoingLight += diffuseColor.rgb * .12;" } });
  const drops = new Swarm(dropGeo(), wet, max * 2);
  // vòng nước loang khi giọt chạm
  const rings = new Swarm(new THREE.TorusGeometry(1, 0.075, 4, 20).rotateX(Math.PI / 2).scale(1, 0.5, 1), wet, max);
  group.add(drops.mesh, rings.mesh);
  const r = rng(5);
  const seed = Array.from({ length: max }, (_, i) => {
    const a = r() * TAU;
    const q = Math.sqrt((i + 0.5) / max);
    return { x: Math.cos(a) * q, z: Math.sin(a) * q, phase: r(), size: 0.8 + r() * 0.4 };
  });
  return {
    group,
    /** k: độ dày 0..1; đám mây tâm (cx, cy) rộng w. */
    update(k: number, t: number, cx: number, cy: number, cz: number, w: number) {
      drops.begin();
      rings.begin();
      if (k > 0.01) {
        seed.forEach((s, i) => {
          if (((i * 7) % max) / max > k) return;
          const x = clamp(cx + s.x * 1.32 * w, -3.75, 3.75);
          const z = clamp(cz + s.z * 0.62 * w, -2, 2.1);
          const ground = surface(x, z);
          const fall = cy - ground;
          const speed = 2.7;
          const loop = fall / speed + 0.5;
          const u = ((t / loop + s.phase) % 1) * loop;
          const y = cy - u * speed;
          const size = 0.082 * s.size;
          if (y > ground + 0.04) drops.put(x, y, z, size * ss(0, 0.12, u));
          else {
            const v = clamp((u - fall / speed) / 0.5);
            if (!splash(x, z)) {
              for (const d of [-1, 1]) drops.put(x + d * 0.13 * v, ground + 0.03 + 0.42 * v * (0.8 - v), z + 0.05 * d * v, 0.03 * (1 - v), 0, 0, -d * 0.7);
              return;
            }
            const grow = 0.05 + 0.17 * Math.sqrt(v);
            const thin = (1 - v) * grow;
            if (thin > 0.004) rings.put(x, ground + 0.02, z, [grow, thin * 1.4, grow]);
          }
        });
      }
      drops.end();
      rings.end();
    },
  };
}

export function makeSnow(air: Air, surface: Surface, max = 64) {
  // bông tuyết: ba que bo tròn bắt chéo, nặn từ một mẩu đất trắng
  const flake = new Parts();
  for (let i = 0; i < 3; i++) flake.add(new THREE.CapsuleGeometry(0.2, 1.55, 2, 6), 0xffffff, { r: [0, 0, (i * Math.PI) / 3] });
  const mat = airy(craft({ rough: 0.9, grain: 0.03, bump: 0, rim: 0.4, rimColor: 0xe6f2ff }), air, { bare: true, extra: { key: "flake", light: "outgoingLight += diffuseColor.rgb * .16;" } });
  const flakes = new Swarm(flake.geometry(), mat, max);
  const r = rng(8);
  const seed = Array.from({ length: max }, (_, i) => {
    const a = r() * TAU;
    const q = Math.sqrt((i + 0.5) / max);
    return { x: Math.cos(a) * q, z: Math.sin(a) * q, phase: r(), size: 0.75 + r() * 0.55, spin: r() * 6 };
  });
  return {
    group: flakes.mesh,
    update(k: number, t: number, cx: number, cy: number, cz: number) {
      flakes.begin();
      if (k > 0.01)
        seed.forEach((s, i) => {
          if (((i * 11) % max) / max > k) return;
          const sway = Math.sin(t * 1.2 + s.spin) * 0.16;
          const x = clamp(cx + s.x * 2.5 + sway, -3.8, 3.8);
          const z = clamp(cz + s.z * 1.6 + sway * 0.4, -2.1, 2.2);
          const ground = surface(x, z);
          const fall = cy - ground;
          const u = (t * (0.75 / fall) + s.phase) % 1;
          const y = cy - u * fall;
          flakes.put(x, y + 0.04, z, 0.092 * s.size * ss(0, 0.08, u) * ss(1, 0.94, u), 0.5 * Math.sin(t * 0.9 + s.spin), 0.6 * Math.sin(t * 0.7 + s.spin * 2), s.spin + t * 0.4);
        });
      flakes.end();
    },
  };
}

/** Hơi nước: hạt nước nhỏ rời MẶT NƯỚC, càng lên càng trắng và xốp, tụ về chỗ sẽ thành mây. */
export function makeVapor(air: Air, max = 34) {
  const group = new THREE.Group();
  const bead = airy(craft({ vc: false, rough: 0.5, grain: 0, bump: 0, rim: 0.7, rimColor: 0xffffff, env: 1.3 }), air, { bare: true, extra: { key: "vapor", light: "diffuseColor.a = mix(.68, .98, pow(1. - saturate(dot(normal, normalize(vViewPosition))), 1.3));\noutgoingLight = outgoingLight * .85 + diffuseColor.rgb * .3;" } });
  bead.transparent = true;
  bead.depthWrite = false;
  const beads = new Swarm(sph(1, 14, 9), bead, max, true);
  // sợi hơi uốn cong: dấu hiệu "bốc hơi" bé nào cũng nhận ra
  const S = new THREE.CatmullRomCurve3([V(0.04, -0.5, 0), V(0.12, -0.24, 0), V(-0.04, 0.04, 0), V(-0.1, 0.24, 0), V(0.02, 0.5, 0)]);
  const tube = new THREE.TubeGeometry(S, 30, 0.07, 10, false);
  const p = tube.attributes.position as THREE.BufferAttribute;
  const c = V();
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor(i / 11) / 30;
    S.getPointAt(u, c);
    const k = Math.sin(Math.PI * clamp(u, 0.0, 1)) ** 0.6;
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * k, c.y + (p.getY(i) - c.y) * k, c.z + (p.getZ(i) - c.z) * k);
  }
  const wisps = new Swarm(tube, bead, 7, true);
  beads.mesh.renderOrder = wisps.mesh.renderOrder = 6;
  group.add(beads.mesh, wisps.mesh);
  const r = rng(21);
  const seed = Array.from({ length: max }, (_, i) => ({ x: r() * 2 - 1, z: r() * 2 - 1, phase: (i * 0.618) % 1, size: 0.75 + r() * 0.5, w: r() * 6 }));
  const blue = new THREE.Color(0x7cc9e2);
  const white = new THREE.Color(0xfbfaf6);
  const tint = new THREE.Color();
  return {
    group,
    /** from: tâm mặt nước, spread: nửa rộng; to: chỗ mây tụ. */
    update(k: number, t: number, from: THREE.Vector3, spread: [number, number], to: THREE.Vector3) {
      beads.begin();
      wisps.begin();
      if (k > 0.01) {
        const n = Math.round(max * clamp(k));
        for (let i = 0; i < n; i++) {
          const s = seed[i]!;
          const u = (t * 0.17 + s.phase) % 1;
          const rise = u * u * (1.6 - 0.6 * u);
          const pull = ss(0.35, 1, u);
          const x = mix(from.x + s.x * spread[0], to.x + s.x * 0.7, pull) + 0.09 * Math.sin(u * 13 + s.w);
          const z = mix(from.z + s.z * spread[1], to.z + s.z * 0.25, pull);
          const size = mix(0.055, 0.15, ss(0.1, 0.8, u)) * s.size * ss(0, 0.07, u) * ss(1, 0.86, u);
          beads.put(x, mix(from.y, to.y, rise), z, [size, size * mix(1.25, 0.92, u), size], 0, 0, 0, tint.copy(blue).lerp(white, ss(0.08, 0.6, u)));
        }
        for (let i = 0; i < 5; i++) {
          const s = seed[i + 5]!;
          const u = (t * 0.2 + i / 5) % 1;
          const size = 1.15 * Math.sin(Math.PI * clamp(u * 1.05)) * clamp(k * 1.2);
          const x = from.x + (((i * 2) % 5) / 2 - 1) * spread[0] * 0.92;
          wisps.put(x, from.y + 0.42 + u * 1.25, from.z + s.z * spread[1] * 0.6, [size, size * 1.05, size], 0, Math.sin(t * 1.3 + i) * 0.5, 0, tint.copy(blue).lerp(white, 0.35 + 0.65 * u));
        }
      }
      beads.end();
      wisps.end();
    },
  };
}

/** Gió: dải giấy trắng uốn lượn thổi ngang, cuộn đuôi, kèm vài chiếc lá bay. */
export function makeWind(air: Air) {
  const group = new THREE.Group();
  const head = { value: 0 };
  const parts = new Parts();
  const lanes: [number, number, number][] = [[2.7, 0.9, 1], [3.55, -0.2, 1.15], [1.95, 1.7, 0.85]];
  lanes.forEach(([y, z, s], i) => {
    const pts = [V(-3.9, y, z), V(-2.4, y + 0.28 * s, z), V(-0.7, y - 0.16 * s, z), V(1.2, y + 0.2 * s, z), V(2.5, y + 0.12 * s, z), V(3.1, y + 0.55 * s, z), V(2.6, y + 0.86 * s, z + 0.05), V(2.25, y + 0.56 * s, z + 0.1), V(2.5, y + 0.4 * s, z + 0.12)];
    const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const g = new THREE.TubeGeometry(curve, 80, 0.085 * s, 7, false);
    const p = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const c = V();
    for (let k = 0; k < p.count; k++) {
      const u = Math.floor(k / 8) / 80;
      curve.getPointAt(u, c);
      // giữ tâm ống trong uv/normal không đủ chỗ: thu nhỏ hai đầu ngay tại đây
      const w = Math.sin(Math.PI * clamp(u, 0.002, 0.998)) ** 0.5;
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * w, c.y + (p.getY(k) - c.y) * w * 0.8, c.z + (p.getZ(k) - c.z) * w);
      uv.setXY(k, u, i * 0.13);
    }
    parts.add(g, 0xfdfaf2);
  });
  const mat = airy(craft({ rough: 0.8, grain: 0, bump: 0, rim: 0.2 }), air, {
    bare: true,
    extra: {
      key: "wind",
      uniforms: { uHead: head },
      vertexHead: "varying vec2 vRun;",
      vertex: "vRun = uv;",
      head: "varying vec2 vRun; uniform float uHead;",
      color: `float run = fract(uHead - vRun.y) * 1.9 - .15;
diffuseColor.a *= smoothstep(run - .62, run - .3, vRun.x) * smoothstep(run, run - .1, vRun.x) * .9;`,
      light: "outgoingLight += diffuseColor.rgb * .12;",
    },
  });
  mat.transparent = true;
  mat.depthWrite = false;
  const ribbons = parts.mesh(mat, group, false, false);
  ribbons.userData.ghost = true;
  ribbons.renderOrder = 6;
  const leaf = new Swarm(slab(roundedPoly([[0, -1], [0.55, -0.1], [0, 1.1], [-0.55, -0.1]], 0.42), 0.16, 0.06, 4), airy(craft({ vc: false, color: 0xe59a3c, rough: 0.8, bump: 0 }), air, { bare: true }), 9);
  group.add(leaf.mesh);
  const r = rng(3);
  const seed = Array.from({ length: 9 }, (_, i) => ({ y: 1.7 + r() * 2.4, z: -0.8 + r() * 2.2, phase: i / 9, w: r() * 6 }));
  return {
    group,
    update(k: number, t: number) {
      head.value = t * 0.34;
      ribbons.visible = k > 0.45;
      mat.opacity = k;
      leaf.begin();
      if (k > 0.45)
        for (const s of seed) {
          const u = (t * 0.3 + s.phase) % 1;
          leaf.put(mix(-3.8, 4.2, u), s.y + 0.35 * Math.sin(u * 9 + s.w), s.z, 0.19 * k * Math.sin(Math.PI * u) ** 0.4, t * 2.4 + s.w, t * 1.7, t * 2 + s.w);
        }
      leaf.end();
    },
  };
}

/** Tia chớp đất nặn vàng bật ra dưới mây; sáng một nhịp mềm mỗi vài giây, không nhấp nháy. */
export function makeBolt(air: Air) {
  const shape = roundedPoly([[0.1, 0.95], [0.52, 0.95], [0.26, 0.28], [0.56, 0.28], [-0.22, -0.98], [0.02, -0.1], [-0.36, -0.1]], 0.06);
  const mat = airy(craft({ vc: false, color: 0xffcf3f, rough: 0.5, grain: 0.05, bump: 0, rim: 0.3 }), air, { glows: true, extra: { key: "bolt", light: "outgoingLight = diffuseColor.rgb * mix(.8, 1.05, saturate(dot(normal, normalize(vec3(-.3, .5, .8)))));" } });
  const mesh = new THREE.Mesh(slab(shape, 0.26, 0.07, 6), mat);
  mesh.castShadow = false;
  return {
    mesh,
    /** Trả về độ lóe sáng 0..1 cho cả cảnh. */
    update(k: number, t: number, x: number, y: number, z: number): number {
      const u = (t * 0.36) % 1;
      const pop = ss(0, 0.05, u) * ss(0.62, 0.45, u) * k;
      mesh.visible = pop > 0.01;
      mesh.position.set(x, y - 0.75 * pop, z);
      mesh.scale.setScalar(Math.max(0.001, pop * 0.92 * (1 + 0.12 * Math.sin(Math.min(1, u / 0.12) * Math.PI))));
      return ss(0, 0.04, u) * ss(0.4, 0.1, u) * k;
    },
  };
}

/** Giọt nước to trong veo: tia nắng đi vào một bên, bảy màu xoè ra bên kia. */
export function makePrism(air: Air) {
  const group = new THREE.Group();
  const mat = airy(craft({ vc: false, color: 0x9fdcf0, rough: 0.08, grain: 0, bump: 0, rim: 1.1, rimColor: 0xffffff, env: 2 }), air, {
    bare: true,
    extra: { key: "bigdrop", light: "float rimA = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 1.6);\ndiffuseColor.a = mix(.42, .95, rimA);\noutgoingLight += vec3(.1, .16, .18);" },
  });
  mat.transparent = true;
  const drop = new THREE.Mesh(dropGeo(48, 4), mat);
  drop.scale.setScalar(0.46);
  drop.renderOrder = 6;
  const ray = { value: 0 };
  const fan = new Parts();
  // tia nắng trắng vàng: từ mặt trời (trái, trên) tới giọt
  const beamFrom = V(-2.6, 0.75, -0.4);
  const tube = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => {
    const d = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r1, r0, d.length(), 14, 12, false);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return g;
  };
  fan.add(tube(beamFrom, V(-0.1, 0.02, 0), 0.075, 0.075), 0xffe08a);
  RAINBOW.forEach((color, i) => {
    const a = -0.1 - i * 0.082;
    fan.add(tube(V(0.12, 0.03 - i * 0.012, 0.02), V(2.35 * Math.cos(a), 2.35 * Math.sin(a) + 0.02, 0.35), 0.028, 0.092), color);
  });
  const light = fan.mesh(
    airy(craft({ rough: 0.7, grain: 0, bump: 0, rim: 0.1 }), air, {
      glows: true,
      extra: {
        key: "fan",
        uniforms: { uRay: ray },
        vertexHead: "varying float vX;",
        vertex: "vX = position.x;",
        head: "varying float vX; uniform float uRay;",
        color: "diffuseColor.a = smoothstep(uRay + .02, uRay - .16, vX) * smoothstep(-2.6, -2.1, vX) * smoothstep(2.4, 1.9, vX);",
        light: "outgoingLight = diffuseColor.rgb;",
      },
    }),
    group,
    false,
    false,
  );
  const lightMat = light.material as THREE.MeshStandardMaterial;
  lightMat.transparent = true;
  light.renderOrder = 5;
  group.add(drop);
  group.traverse((o) => void (o.userData.ghost = true));
  return {
    group,
    drop,
    update(k: number, t: number, since: number) {
      group.visible = k > 0.01;
      drop.scale.setScalar(0.46 * Math.max(0.001, k) * (1 + 0.015 * Math.sin(t * 2)));
      ray.value = mix(-2.7, 2.7, clamp(since / 2.6)) * k;
      light.visible = k > 0.4;
    },
  };
}
