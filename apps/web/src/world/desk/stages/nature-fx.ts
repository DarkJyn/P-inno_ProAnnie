/** Nước, tuyết, gió, chớp và giọt nước tách màu. Hạt nào cũng có thật trong không gian, chạm đúng mặt đất hay mặt nước. */
import * as THREE from "three";
import { Parts, V, clamp, craft, lathe, mix, rng, ss } from "../kit";
import { roundedPoly, slab, starShape, withDetail } from "../props/shapes";
import { airy, Swarm, type Air } from "./nature-air";
import { RAINBOW } from "./nature-sky";

const TAU = Math.PI * 2;
type Surface = (x: number, z: number) => number;

/** Giọt nước đất nặn: bụng tròn, chóp thon. Tâm ở bụng. */
const dropGeo = (seg = 8, fine = 1) => lathe([[0.0001, -1], [0.62, -0.78], [0.95, -0.2], [0.72, 0.5], [0.3, 1.25], [0.06, 1.85], [0.0001, 1.95]], seg, true, fine);

/** splash: chỗ này là mặt nước (giọt loang thành vòng) hay đất (giọt vỡ bắn lên). */
export function makeRain(air: Air, surface: Surface, splash: (x: number, z: number) => boolean, max = 84) {
  const group = new THREE.Group();
  const wet = airy(craft({ vc: false, color: 0x7fcdee, rough: 0.18, grain: 0, bump: 0, rim: 0.8, rimColor: 0xe8fbff, env: 1.6 }), air, { bare: true, extra: { key: "drop", light: "outgoingLight += diffuseColor.rgb * .22;" } });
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
          const speed = 3.3;
          const loop = fall / speed + 0.5;
          const u = ((t / loop + s.phase) % 1) * loop;
          const y = cy - u * speed;
          // giọt to, đếm được từ xa: màn điện thoại vẫn thấy rõ là đang mưa
          const size = 0.118 * s.size;
          if (y > ground + 0.04) drops.put(x, y, z, size * ss(0, 0.12, u));
          else {
            const v = clamp((u - fall / speed) / 0.5);
            if (!splash(x, z)) {
              for (const d of [-1, 1]) drops.put(x + d * 0.13 * v, ground + 0.03 + 0.42 * v * (0.8 - v), z + 0.05 * d * v, 0.042 * (1 - v), 0, 0, -d * 0.7);
              return;
            }
            const grow = 0.06 + 0.2 * Math.sqrt(v);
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

/** Số luồng hơi và số cụm mỗi luồng: cụm sau gối lên cụm trước nên cả luồng liền một dải, không thấy từng hạt. */
const PLUMES = 3;
const PUFFS = 30;
/** Hơi nước trong vòng chọn: ba sợi uốn lượn như khói ấm trà, hình mà bé nào cũng từng thấy. */
const STRANDS = 3;
const BEADS = 22;

/**
 * Hơi nước: những dải sương mềm uốn lượn rời MẶT NƯỚC, toả rộng dần rồi tụ về chỗ sẽ thành mây.
 * Mỗi cụm là một tấm quay mặt về máy quay, tan dần ra rìa nên không có mép cứng nào.
 */
export function makeVapor(air: Air) {
  const n = PLUMES * PUFFS + STRANDS * BEADS;
  const g = new THREE.InstancedBufferGeometry();
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  // aPuff: tâm và bán kính; aLook: độ đậm, góc xoay
  const puff = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const look = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("aPuff", puff);
  g.setAttribute("aLook", look);
  g.instanceCount = n;
  const mesh = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uNight: air.uNight },
      vertexShader: `attribute vec4 aPuff; attribute vec2 aLook; varying vec2 vQ; varying vec2 vLook;
void main() { vQ = position.xy; vLook = aLook; vec4 c = modelViewMatrix * vec4(aPuff.xyz, 1.); c.xy += position.xy * aPuff.w; gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform float uNight; varying vec2 vQ; varying vec2 vLook;
void main() {
float a = atan(vQ.y, vQ.x) + vLook.y;
float r = length(vQ) * (1. + .1 * sin(a * 3.) + .06 * sin(a * 5. + 1.));
float m = smoothstep(1., .0, r);
vec3 c = mix(vec3(.82, .92, .97), vec3(1., .995, .975), smoothstep(-.7, .5, vQ.y)) * mix(1., .55, uNight);
gl_FragColor = vec4(c, m * m * vLook.x);
#include <colorspace_fragment>
}`,
      transparent: true,
      depthWrite: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.raycast = () => {};
  mesh.userData.ghost = true;
  const r = rng(21);
  const plumes = Array.from({ length: PLUMES }, (_, i) => ({ x: (i / (PLUMES - 1)) * 2 - 1, z: [0.35, -0.5, 0.6][i]!, w: r() * TAU, tall: 0.86 + r() * 0.28 }));
  return {
    group: mesh,
    /** from: tâm mặt nước, spread: nửa rộng; to: chỗ mây tụ. ask: đang là một đáp án: hơi dồn đậm trong vòng tròn này, show 0..1, joy: vừa chọn đúng 0..1. */
    update(k: number, t: number, from: THREE.Vector3, spread: [number, number], to: THREE.Vector3, ask: { at: THREE.Vector3; r: number; show: number; joy: number }) {
      mesh.visible = k > 0.01;
      if (!mesh.visible) return;
      let at = 0;
      for (const p of plumes)
        for (let i = 0; i < PUFFS; i++) {
          const u = (i / PUFFS + t * 0.16) % 1;
          // nhịp bắt đầu thì luồng cao dần từ mặt nước chứ không hiện sẵn
          const reach = clamp(k * 1.25 * p.tall);
          const pull = ss(0.45, 1, u) * 0.92;
          const curl = (0.05 + 0.3 * u) * (1 - 0.6 * pull);
          const x = mix(from.x + p.x * spread[0], to.x + p.x * 0.5, pull) + curl * Math.sin(u * 8.5 + p.w - t * 0.75);
          const z = mix(from.z + p.z * spread[1], to.z, pull);
          const size = mix(0.13, 0.5, ss(0, 0.7, u)) * (1 + 0.2 * Math.sin(i * 2.4 + p.w));
          puff.setXYZW(at, x, from.y + 0.07 + (to.y - from.y) * u, z, size);
          look.setXY(at, 0.42 * (1 - 0.72 * ask.show) * ss(0, 0.05, u) * ss(1, 0.72, u) * ss(reach + 0.02, reach - 0.25, u), i * 1.9 + t * 0.25);
          at++;
        }
      for (let s = 0; s < STRANDS; s++)
        for (let i = 0; i < BEADS; i++) {
          const u = (i / BEADS + t * (0.2 + 0.12 * ask.joy)) % 1;
          const y = mix(-0.86, 0.8, u);
          // sợi giữa cao hơn, cả ba nằm gọn trong lòng vòng
          const x = (s - 1) * 0.42 + 0.13 * Math.sin(u * 8 - t * 1.1 + s * 0.5);
          const size = ask.r * mix(0.17, 0.27, u) * (1 + 0.3 * ask.joy);
          puff.setXYZW(at, ask.at.x + x * ask.r, ask.at.y + (y + (s === 1 ? 0.06 : -0.03)) * ask.r, ask.at.z + 0.05, size);
          look.setXY(at, ask.show * 0.8 * ss(0, 0.16, u) * ss(1, 0.72, u), i * 1.9);
          at++;
        }
      puff.needsUpdate = look.needsUpdate = true;
    },
  };
}

/** Mừng bé chọn đúng: chùm sao giấy nhỏ bung quanh vòng rồi rơi nhẹ, tắt trong hơn một giây. */
export function makeSparkles(air: Air, count = 10) {
  const g = withDetail(0.5, () => slab(starShape(0.13, 0.062, 0.026), 0.04, 0.014, 2));
  const mat = airy(craft({ rough: 0.6, grain: 0, bump: 0, rim: 0, vc: false }), air, { glows: true, extra: { key: "star", light: "outgoingLight = diffuseColor.rgb;" } });
  const swarm = new Swarm(g, mat, count, true);
  const tints = [new THREE.Color(0xffd34d), new THREE.Color(0xfff4cf), new THREE.Color(0xffbf3a)];
  return {
    mesh: swarm.mesh,
    /** u: giây kể từ lúc chọn đúng. */
    update(u: number, at: THREE.Vector3, r: number, wide = 1) {
      swarm.begin();
      if (u >= 0 && u < 1.5)
        for (let i = 0; i < count; i++) {
          const a = (i / count) * TAU + 0.3 * (i % 3);
          const out = r * (1 + (0.35 + 0.28 * ((i * 0.38) % 1)) * (1 - Math.exp(-u * 4.5)));
          const size = (0.75 + 0.5 * ((i * 0.62) % 1)) * ss(0, 0.16, u) * ss(1.5, 0.75, u);
          swarm.put(at.x + Math.cos(a) * out * wide, at.y + Math.sin(a) * out - 0.32 * u * u, at.z + 0.2, size, 0, 0, a + u * (i % 2 ? 1.6 : -1.6), tints[i % 3]);
        }
      swarm.end();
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
    const g = new THREE.TubeGeometry(curve, 80, 0.105 * s, 7, false);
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
          leaf.put(mix(-3.8, 4.2, u), s.y + 0.35 * Math.sin(u * 9 + s.w), s.z, 0.25 * k * Math.sin(Math.PI * u) ** 0.4, t * 2.4 + s.w, t * 1.7, t * 2 + s.w);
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
        color: "diffuseColor.a = smoothstep(uRay + .02, uRay - .16, vX) * smoothstep(-2.6, -2.1, vX) * smoothstep(2.35, 1.35, vX);",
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
