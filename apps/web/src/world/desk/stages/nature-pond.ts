/** Cư dân ao: ổ trứng ếch, nòng nọc, nòng nọc mọc chân, ếch con còn đuôi, ếch lớn; và vật nổi / chìm của câu hỏi. */
import * as THREE from "three";
import { Parts, V, clamp, craft, mix, rng, sph, ss } from "../kit";
import { makeProp } from "../props";
import { Clay } from "../props/clay";
import { airy, airyToy, Swarm, type Air } from "./nature-air";
import type { Actor } from "./nature-plan";

export interface PondPlaces {
  level: number;
  /** Mặt lá súng lớn. */
  pad: THREE.Vector3;
  /** Giữa khoảng nước trống sát vách cắt. */
  open: THREE.Vector3;
  /** Chỗ ổ trứng bám. */
  nest: THREE.Vector3;
  bottom(x: number, z: number): number;
}

export interface Performer {
  group: THREE.Group;
  /** Chỗ đang ở, để Annie nhìn theo. */
  at: THREE.Vector3;
  show(actor: Actor | null): void;
  update(t: number, dt: number, still: boolean): void;
  /** Vật tự tạo của các diễn viên cũ đã rời cảnh. */
  dispose(): void;
}

interface Role {
  key: string;
  body: THREE.Group;
  actor: Actor;
  k: number;
  goal: number;
  born: number;
  tick?(t: number): void;
}

/** Ổ trứng ếch: chùm hạt thạch trong, mỗi hạt một chấm đen. */
function spawnCluster(air: Air): { group: THREE.Group; tick(t: number): void } {
  const group = new THREE.Group();
  const jelly = airy(craft({ vc: false, color: 0xd9f2ea, rough: 0.12, grain: 0, bump: 0, rim: 1, rimColor: 0xffffff, env: 1.8 }), air, {
    bare: true,
    extra: { key: "jelly", light: "diffuseColor.a = mix(.3, .92, pow(1. - saturate(dot(normal, normalize(vViewPosition))), 1.5));\noutgoingLight += vec3(.05, .08, .07);" },
  });
  jelly.transparent = true;
  const yolk = airy(craft({ vc: false, color: 0x2b2a2c, rough: 0.35, grain: 0, bump: 0, rim: 0.5 }), air, { bare: true });
  const r = rng(6);
  const spots: THREE.Vector3[] = [];
  for (let i = 0; i < 4000 && spots.length < 21; i++) {
    const p = V((r() * 2 - 1) * 0.6, (r() * 2 - 1) * 0.36, (r() * 2 - 1) * 0.34);
    if ((p.x / 0.6) ** 2 + (p.y / 0.36) ** 2 + (p.z / 0.34) ** 2 > 1) continue;
    if (spots.every((q) => q.distanceTo(p) > 0.215)) spots.push(p);
  }
  spots.sort((a, b) => a.z - b.z);
  const shells = new Swarm(sph(0.145, 20, 14), jelly, spots.length);
  const dots = new Swarm(sph(0.058, 14, 10), yolk, spots.length);
  shells.mesh.renderOrder = 2;
  group.add(dots.mesh, shells.mesh);
  return {
    group,
    tick(t) {
      shells.begin();
      dots.begin();
      spots.forEach((p, i) => {
        const y = p.y + 0.012 * Math.sin(t * 1.1 + i);
        shells.put(p.x, y, p.z, 1);
        // phôi cựa mình bên trong
        dots.put(p.x + 0.018 * Math.sin(t * 1.9 + i * 2.1), y + 0.012 * Math.cos(t * 1.6 + i), p.z + 0.02, [1.15 + 0.15 * Math.sin(t * 2 + i), 0.95, 1]);
      });
      shells.end();
      dots.end();
    },
  };
}

/** Bốn cái chân nhỏ hoặc cái đuôi gắn thêm cho nòng nọc / ếch con. */
function extraLimbs(air: Air, kind: "legs" | "tail", color: number): THREE.Mesh {
  const clay = new Clay(color, 0.06);
  if (kind === "legs") {
    for (const s of [-1, 1]) {
      clay.limb([s * 0.1, 0.3, 0.02], [s * 0.3, 0.16, -0.06], 0.075, 0.06).limb([s * 0.3, 0.16, -0.06], [s * 0.27, 0.03, 0.12], 0.06, 0.045);
      clay.ball([s * 0.28, 0.025, 0.17], [0.085, 0.035, 0.08]);
      clay.limb([s * 0.12, 0.26, 0.3], [s * 0.28, 0.1, 0.38], 0.05, 0.04).ball([s * 0.29, 0.075, 0.42], [0.06, 0.032, 0.06]);
    }
  } else clay.rope([[0, 0.24, -0.3], [0.05, 0.2, -0.5], [0.14, 0.2, -0.72]], [0.13, 0.09, 0.03]);
  const m = new THREE.Mesh(clay.geometry(0.035, { cell: 0.045, detail: 1 }), airy(craft({ rough: 0.78, grain: 0.1, bump: 0, rim: 0.26 }), air, { bare: true }));
  m.castShadow = true;
  return m;
}

export function makePerformer(air: Air, place: PondPlaces): Performer {
  const group = new THREE.Group();
  const at = place.open.clone();
  const roles: Role[] = [];
  const mat = airyToy(air, { bare: true });
  let clock = 0;

  const bubbleMat = airy(craft({ vc: false, color: 0xe9fbff, rough: 0.1, grain: 0, bump: 0, rim: 1.2, rimColor: 0xffffff }), air, { bare: true });
  const bubbles = new Swarm(sph(1, 12, 9), bubbleMat, 10);
  group.add(bubbles.mesh);

  function build(a: Actor): Role {
    const body = new THREE.Group();
    const role: Role = { key: `${a.kind}:${a.prop}:${a.mode}`, body, actor: a, k: 0, goal: 1, born: clock };
    if (a.kind === "spawn") {
      const s = spawnCluster(air);
      s.group.scale.setScalar(1.55);
      body.add(s.group);
      role.tick = s.tick;
      return role;
    }
    const size = a.kind === "froglet" ? 0.86 : a.kind === "frog" ? 1.42 : a.kind === "tadpole" ? 1.35 : a.kind === "legs" ? 1.5 : 1.15;
    const prop = makeProp(a.prop, { size, detail: a.kind === "prop" ? 1 : 2 });
    const toy = mat;
    prop.group.traverse((o) => {
      const m = o as THREE.Mesh;
      // chỉ vật đất nặn mới đổi được sang vật liệu có không khí; vật giấy giữ nguyên
      if (m.isMesh && m.geometry.getAttribute("aFinish")) m.material = toy;
    });
    body.add(prop.group);
    if (a.kind === "legs") {
      const legs = extraLimbs(air, "legs", 0x5f8a3c);
      legs.scale.setScalar(1.15);
      body.add(legs);
    }
    if (a.kind === "froglet") {
      const tail = extraLimbs(air, "tail", 0x7fb548);
      tail.scale.setScalar(0.8);
      body.add(tail);
    }
    return role;
  }

  /** Vật của bộ đồ dùng chung hình học: chỉ giải phóng thứ tự tạo. */
  function drop(r: Role) {
    r.body.removeFromParent();
    r.body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.geometry.getAttribute("aFinish")) return;
      let p: THREE.Object3D | null = m;
      while (p && !p.name.startsWith("prop:")) p = p.parent;
      if (p) return;
      m.geometry.dispose();
      if (m.material !== mat) (m.material as THREE.Material).dispose();
      if ((m as THREE.InstancedMesh).isInstancedMesh) (m as THREE.InstancedMesh).dispose();
    });
  }

  function move(r: Role, t: number, still: boolean) {
    const { body, actor } = r;
    const age = still ? 9 : clock - r.born;
    const o = place.open;
    if (actor.kind === "spawn") {
      body.position.copy(place.nest).setY(place.nest.y + 0.02 * Math.sin(t * 0.9));
      r.tick?.(still ? 1 : t);
    } else if (actor.mode === "swim") {
      const w = still ? 0.6 : t * 0.62;
      const x = Math.cos(w) * 1.45;
      const z = Math.sin(w) * 0.3;
      body.position.set(o.x + x, o.y - 0.36 + 0.1 * Math.sin(w * 2.3), o.z + z);
      // đầu hướng theo đường bơi, luôn hơi quay về phía bé
      body.rotation.y = 1.32 * Math.tanh(-2.8 * Math.sin(w)) + (still ? 0 : 0.16 * Math.sin(t * 7));
      body.rotation.z = 0.05 * Math.sin(t * 7 + 1);
    } else if (actor.mode === "float") {
      body.position.set(o.x, place.level - 0.1 + 0.035 * Math.sin(t * 1.5) + 1.1 * (1 - ss(0, 0.55, age)), o.z);
      body.rotation.z = 0.07 * Math.sin(t * 1.2);
      body.rotation.x = 0.05 * Math.sin(t * 0.9 + 1);
    } else if (actor.mode === "sink") {
      const u = clamp((age - 0.3) / 1.9);
      const floor = place.bottom(o.x, o.z) - 0.04;
      body.position.set(o.x + 0.12 * Math.sin(u * 7) * (1 - u), mix(place.level + 0.55, floor, u * u * (1.7 - 0.7 * u)), o.z);
      body.rotation.z = 0.28 * Math.sin(u * 8) * (1 - u);
    } else {
      // ngồi trên lá súng, thỉnh thoảng nhún một cái
      const hop = still ? 0 : Math.max(0, Math.sin(t * 1.5 - 0.6)) ** 10;
      body.position.copy(place.pad).setY(place.pad.y + 0.34 * hop);
      body.scale.y *= 1 + 0.1 * hop;
    }
  }

  return {
    group,
    at,
    show(actor) {
      const key = actor ? `${actor.kind}:${actor.prop}:${actor.mode}` : "";
      for (const r of roles) r.goal = r.key === key ? 1 : 0;
      if (!actor || roles.some((r) => r.key === key)) return;
      const r = build(actor);
      roles.push(r);
      group.add(r.body);
    },
    update(t, dt, still) {
      clock += dt;
      let lead: Role | null = null;
      for (let i = roles.length - 1; i >= 0; i--) {
        const r = roles[i]!;
        // con cũ thu lại xong con mới mới bật ra, cho bé thấy "biến thành"
        const wait = r.goal === 1 && roles.some((q) => q !== r && q.k > 0.25);
        if (!wait) r.k = still ? r.goal : r.k + (r.goal - r.k) * (1 - Math.exp(-dt * (r.goal ? 7 : 12)));
        else r.born = clock;
        if (r.goal === 0 && r.k < 0.02) {
          drop(r);
          roles.splice(i, 1);
          continue;
        }
        const pop = r.k * (1 + 0.5 * r.k * (1 - r.k) * r.goal);
        r.body.scale.setScalar(Math.max(0.001, pop));
        move(r, t, still);
        if (r.goal) lead = r;
      }
      bubbles.begin();
      if (lead) {
        at.copy(lead.body.position).setY(lead.body.position.y + 0.4);
        if (lead.actor.mode === "swim" || lead.actor.mode === "sink") {
          for (let i = 0; i < 6; i++) {
            const u = (t * 0.32 + i / 6) % 1;
            const y = lead.body.position.y + 0.35 + u * 1.2;
            if (y < place.level - 0.03) bubbles.put(lead.body.position.x + 0.12 * Math.sin(i * 2.4 + u * 6), y, lead.body.position.z + 0.12, 0.035 + 0.02 * (i % 3), 0, 0, 0);
          }
        }
      }
      bubbles.end();
    },
    dispose() {
      roles.splice(0).forEach(drop);
      mat.dispose();
    },
  };
}

/** Lá súng tròn có khía, mép hơi vểnh. */
export function lilyPad(r: number, notch = 0.42): THREE.BufferGeometry {
  const seg = 44;
  const rows = 7;
  const pos: number[] = [];
  const idx: number[] = [];
  const thick = 0.045;
  const point = (u: number, i: number, side: number) => {
    const a = notch / 2 + (i / seg) * (Math.PI * 2 - notch);
    const edge = 1 - 0.12 * Math.exp(-(((i / seg) * 14) ** 2)) - 0.12 * Math.exp(-(((1 - i / seg) * 14) ** 2));
    const q = r * u * edge;
    const lip = 0.075 * ss(0.78, 1, u) * r;
    return [Math.cos(a) * q, lip + side * thick * 0.5 * Math.sqrt(Math.max(0, 1 - (u * 0.995) ** 12)), Math.sin(a) * q];
  };
  for (const side of [1, -1]) for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) pos.push(...(point(j / rows, i, side) as [number, number, number]));
  const N = (rows + 1) * (seg + 1);
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < seg; i++) {
      const p = j * (seg + 1) + i;
      const q = p + seg + 1;
      idx.push(p, p + 1, q, p + 1, q + 1, q);
      idx.push(N + p, N + q, N + p + 1, N + p + 1, N + q, N + q + 1);
    }
  // khép mép ngoài và hai cạnh khía
  for (let i = 0; i < seg; i++) {
    const p = rows * (seg + 1) + i;
    idx.push(p, p + 1, N + p, p + 1, N + p + 1, N + p);
  }
  for (let j = 0; j < rows; j++) {
    const p = j * (seg + 1);
    const q = p + seg;
    idx.push(p, p + seg + 1, N + p, p + seg + 1, N + p + seg + 1, N + p);
    idx.push(q, N + q, q + seg + 1, q + seg + 1, N + q, N + q + seg + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Cỏ nến và lau ven ao, một lưới; chân ở y = 0. */
export function reeds(seed: number, count: number, air: Air): THREE.Mesh {
  const r = rng(seed);
  const parts = new Parts();
  for (let i = 0; i < count; i++) {
    const x = (r() - 0.5) * 0.95;
    const z = (r() - 0.5) * 0.5;
    const h = 1.35 + r() * 0.75;
    const lean = (x * 0.35 + (r() - 0.5) * 0.18) * h;
    const curve = new THREE.CatmullRomCurve3([V(x, 0, z), V(x + lean * 0.3, h * 0.5, z), V(x + lean, h, z)]);
    if (i % 2) {
      parts.add(new THREE.TubeGeometry(curve, 10, 0.028, 7, false), 0x7f9a4a);
      const top = curve.getPointAt(1);
      parts.add(new THREE.CapsuleGeometry(0.075, 0.3, 6, 14), 0x7a4a2b, { p: [top.x, top.y - 0.08, top.z], r: [0, 0, -lean * 0.4] });
      parts.add(new THREE.CapsuleGeometry(0.018, 0.16, 3, 7), 0xb58a4e, { p: [top.x + lean * 0.05, top.y + 0.2, top.z], r: [0, 0, -lean * 0.4] });
    } else {
      // lá lau: ống dẹt thon đầu
      const g = new THREE.TubeGeometry(curve, 16, 0.075, 8, false);
      const p = g.attributes.position as THREE.BufferAttribute;
      const c = V();
      for (let k = 0; k < p.count; k++) {
        const u = Math.floor(k / 9) / 16;
        curve.getPointAt(u, c);
        const w = (1 - u) ** 0.6 * 0.96 + 0.02;
        p.setXYZ(k, c.x + (p.getX(k) - c.x) * w, p.getY(k), c.z + (p.getZ(k) - c.z) * w * 0.3);
      }
      const dark = new THREE.Color(0x4f7d3a);
      const light = new THREE.Color(0x93b655);
      parts.add(g, (q) => dark.clone().lerp(light, ss(0.1, h, q.y)));
    }
  }
  return parts.mesh(airy(craft({ rough: 0.8, grain: 0.14, bump: 0, rim: 0.25 }), air, { sway: { from: 0.2, amount: 0.05 } }));
}
