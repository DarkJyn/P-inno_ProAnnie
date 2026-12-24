/** Cư dân ao: ổ trứng ếch, nòng nọc, nòng nọc mọc chân, ếch con còn đuôi, ếch lớn; và vật nổi / chìm của câu hỏi. */
import * as THREE from "three";
import { Parts, V, clamp, craft, mix, rng, sph, ss } from "../kit";
import { makeProp, propParts } from "../props";
import { Clay } from "../props/clay";
import { airy, airyToy, atOnce, kept, Swarm, type Air, type Slices } from "./nature-air";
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
  /** Nặn sẵn một vai để lúc tới lượt không khựng hình. Trả về vật mới nặn (chưa vào cảnh), null nếu đã có. */
  prepare(actor: Actor): Slices<THREE.Object3D | null>;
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

/**
 * Nòng nọc: đầu tròn, mắt to, đuôi mềm có vây quẫy phía sau; cùng màu da với ếch để bé nhận ra vẫn là một bạn.
 * `legs`: đã mọc bốn chân và đuôi ngắn lại. Mũi hướng +z.
 */
function* sculptTadpole(air: Air, legs: boolean): Slices<{ group: THREE.Group; tick(t: number): void }> {
  const group = new THREE.Group();
  const [cy, cz] = [0.42, 0.3];
  const R = [0.5, 0.43, 0.47] as const;
  /** Điểm trên mặt đầu theo hướng (x, y, z). */
  const skin = (x: number, y: number, z: number, out = 1) => {
    const k = out / Math.hypot(x / R[0], y / R[1], z / R[2]);
    return V(x * k, cy + y * k, cz + z * k);
  };
  const top = new THREE.Color(0x5f9238);
  const side = new THREE.Color(0x86b84c);
  const belly = new THREE.Color(0xf1ecc0);
  const mat = airy(craft({ rough: 0.5, grain: 0.06, bump: 0, rim: 0.35, rimColor: 0xf4ffc8 }), air, { bare: true });
  const clay = new Clay(0x86b84c, 0.08).ball([0, cy, cz], [...R]).ball([0, 0.42, -0.12], [0.27, 0.27, 0.3], { k: 0.2 });
  if (legs) {
    // chân sau to, gập như chân ếch; chân trước nhỏ: xoè ra hai bên cho bé đếm đủ bốn chân
    const both = (k: number) => ({ mirror: true, k });
    clay.limb([0.26, 0.28, -0.05], [0.66, 0.36, -0.2], 0.13, 0.1, both(0.08)).limb([0.66, 0.36, -0.2], [0.62, 0.02, -0.12], 0.09, 0.065, both(0.05));
    clay.limb([0.3, 0.2, 0.48], [0.62, 0.04, 0.58], 0.085, 0.065, both(0.06));
    // bàn chân nào cũng có ba ngón tròn đầu, không chân nào cụt
    for (const [x, z, size] of [[0.64, -0.08, 1], [0.65, 0.61, 0.86]] as const) {
      clay.ball([x, -0.02, z], [0.1 * size, 0.055, 0.1 * size], both(0.05));
      for (const turn of [-0.75, 0, 0.75]) {
        const a = 0.75 + turn;
        const reach = 0.2 * size;
        clay.limb([x, -0.03, z], [x + Math.cos(a) * reach, -0.035, z + Math.sin(a) * reach], 0.04, 0.05, both(0.03));
      }
    }
  }
  clay.paint((p, n, base) => void base.copy(side).lerp(top, ss(0.1, 0.95, n.y)).lerp(belly, ss(0.36, 0.16, p.y) * ss(0.42, 0.3, Math.abs(p.x)) * ss(-0.15, 0.2, p.z)));
  const body = new THREE.Mesh(kept(`tadpole${legs}`, () => clay.geometry(0.05, { cell: 0.06, detail: 1 })), mat);
  body.castShadow = true;
  yield;

  // đuôi quay quanh gốc nằm trong bụng nên không bao giờ hở
  const long = legs ? 0.72 : 1.18;
  const fin = new Clay(0x86b84c, 0.1)
    .rope([[0, 0, 0.1], [0, 0, -long * 0.5], [0, 0.03, -long]], [0.2, 0.1, 0.035], { k: 0.1 })
    .ball([0, 0.02, -long * 0.62], [0.05, legs ? 0.15 : 0.24, long * 0.36], { k: 0.09 });
  fin.paint((p, _n, base) => void base.copy(side).lerp(new THREE.Color(0xb9d583), ss(0.08, 0.2, Math.abs(p.y)) * ss(-0.1, -0.4, p.z)));
  const tail = new THREE.Mesh(kept(`fin${legs}`, () => fin.geometry(0.045, { cell: 0.055, detail: 1 })), mat);
  tail.position.set(0, 0.42, -0.22);
  tail.castShadow = true;

  const face = new Parts();
  for (const s of [-1, 1]) {
    const eye = skin(s * 0.55, 0.36, 0.78, 0.94);
    const n = V(s * 0.32, 0.16, 0.93).normalize();
    const on = (d: number, x = 0, y = 0): [number, number, number] => [eye.x + n.x * d + x, eye.y + n.y * d + y, eye.z + n.z * d];
    face.add(sph(0.145, 18, 12), 0xfffdf4, { p: on(0) });
    face.add(sph(0.1, 16, 10), 0x231a18, { p: on(0.062) });
    face.add(sph(0.032, 10, 8), 0xffffff, { p: on(0.148, -0.03, 0.045) });
    const cheek = skin(s * 0.72, -0.12, 0.7, 0.985);
    face.add(sph(0.08, 14, 10), 0xf29a86, { p: [cheek.x, cheek.y, cheek.z], s: [0.9, 0.7, 0.35], r: [0, s * 0.8, 0] });
  }
  const smile = new THREE.CatmullRomCurve3([-0.2, -0.1, 0, 0.1, 0.2].map((x) => skin(x, -0.13 + 1.6 * x * x, 0.9, 1.0)));
  face.add(new THREE.TubeGeometry(smile, 16, 0.017, 7, false), 0x33401f);
  group.add(body, tail);
  face.mesh(airy(craft({ rough: 0.3, grain: 0, bump: 0, rim: 0.1 }), air, { bare: true }), group, false, false);
  return { group, tick: (t) => void (tail.rotation.y = 0.42 * Math.sin(t * 6.5)) };
}

/** Cái đuôi còn sót của ếch con. */
function stubTail(air: Air): THREE.Mesh {
  const clay = new Clay(0x7fb548, 0.06).rope([[0, 0.24, -0.25], [0.3, 0.17, -0.42], [0.66, 0.13, -0.34], [0.88, 0.2, -0.16]], [0.17, 0.13, 0.085, 0.03], {}, 6);
  const m = new THREE.Mesh(kept("stub", () => clay.geometry(0.04, { cell: 0.048, detail: 1 })), airy(craft({ rough: 0.78, grain: 0.1, bump: 0, rim: 0.26 }), air, { bare: true }));
  m.castShadow = true;
  return m;
}

const keyOf = (a: Actor) => `${a.kind}:${a.prop}:${a.mode}`;

export function makePerformer(air: Air, place: PondPlaces): Performer {
  const group = new THREE.Group();
  const at = place.open.clone();
  const roles: Role[] = [];
  /** Vai đã nặn mà chưa tới lượt, hoặc diễn xong đang nghỉ: diễn lại không phải nặn lại. */
  const resting = new Map<string, Role>();
  const mat = airyToy(air, { bare: true });
  let clock = 0;

  const bubbleMat = airy(craft({ vc: false, color: 0xe9fbff, rough: 0.1, grain: 0, bump: 0, rim: 1.2, rimColor: 0xffffff }), air, { bare: true });
  const bubbles = new Swarm(sph(1, 12, 9), bubbleMat, 10);
  group.add(bubbles.mesh);

  function* build(a: Actor): Slices<Role> {
    const body = new THREE.Group();
    const role: Role = { key: keyOf(a), body, actor: a, k: 0, goal: 1, born: clock };
    if (a.kind === "spawn") {
      const s = spawnCluster(air);
      s.group.scale.setScalar(1.55);
      body.add(s.group);
      role.tick = s.tick;
      return role;
    }
    if (a.kind === "tadpole" || a.kind === "legs") {
      const s = yield* sculptTadpole(air, a.kind === "legs");
      s.group.scale.setScalar(a.kind === "legs" ? 0.86 : 0.88);
      body.add(s.group);
      role.tick = s.tick;
      return role;
    }
    const size = a.kind === "froglet" ? 1.1 : a.kind === "frog" ? 1.62 : 1.15;
    propParts(a.prop);
    yield;
    const prop = makeProp(a.prop, { size, detail: 1 });
    const toy = mat;
    prop.group.traverse((o) => {
      const m = o as THREE.Mesh;
      // chỉ vật đất nặn mới đổi được sang vật liệu có không khí; vật giấy giữ nguyên
      if (m.isMesh && m.geometry.getAttribute("aFinish")) m.material = toy;
    });
    body.add(prop.group);
    if (a.kind === "froglet") {
      body.add(stubTail(air));
    }
    return role;
  }

  /** Vật của bộ đồ dùng chung hình học: chỉ giải phóng thứ tự tạo. */
  function discard(r: Role) {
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
      // vòng bơi vừa lòng ao: mũi và chân không thò qua mặt kính phía trước, không cắm vào bờ dốc
      const legged = actor.kind === "legs";
      const x = Math.cos(w) * (legged ? 0.75 : 1.25) + 0.1;
      const z = Math.sin(w) * (legged ? 0.12 : 0.22) - (legged ? 0.25 : 0.2);
      body.position.set(o.x + x, o.y - (legged ? 0.66 : 0.72) + (legged ? 0.03 : 0.07) * Math.sin(w * 2.3), o.z + z);
      // đầu hướng theo đường bơi, luôn hơi quay về phía bé
      // có chân thì quay về phía bé nhiều hơn, thấy đủ cả hai bên chân
      body.rotation.y = (legged ? 0.85 : 1.2) * Math.tanh(-2.8 * Math.sin(w)) + (still ? 0 : 0.06 * Math.sin(t * 6.5 + 2));
      body.rotation.z = 0.05 * Math.sin(t * 7 + 1);
      r.tick?.(still ? 0.4 : t);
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
      const key = actor ? keyOf(actor) : "";
      for (const r of roles) r.goal = r.key === key ? 1 : 0;
      if (!actor || roles.some((r) => r.key === key)) return;
      const r = resting.get(key) ?? atOnce(build(actor));
      resting.delete(key);
      Object.assign(r, { k: 0, goal: 1, born: clock });
      roles.push(r);
      group.add(r.body);
    },
    *prepare(actor) {
      const key = keyOf(actor);
      if (resting.has(key) || roles.some((r) => r.key === key)) return null;
      const r = yield* build(actor);
      // trong lúc nặn từng lát, tới lượt vai này thì `show` đã tự nặn rồi
      if (roles.some((x) => x.key === key)) {
        discard(r);
        return null;
      }
      resting.set(key, r);
      return r.body;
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
          r.body.removeFromParent();
          resting.set(r.key, r);
          roles.splice(i, 1);
          continue;
        }
        const pop = r.k * (1 + 0.5 * r.k * (1 - r.k) * r.goal);
        r.body.scale.setScalar(Math.max(0.001, pop));
        move(r, t, still);
        if (r.goal) lead = r;
      }
      // bong bóng thoát ra trước miệng, không đậu trên đầu
      bubbles.begin();
      if (lead) {
        at.copy(lead.body.position).setY(lead.body.position.y + 0.4);
        if (lead.actor.mode === "swim" || lead.actor.mode === "sink") {
          // bong bóng ở hẳn phía trước mũi, không đè lên mắt
          const ahead = lead.actor.mode === "swim" ? 1.05 * Math.sign(lead.body.rotation.y || 1) : 0.62;
          for (let i = 0; i < 6; i++) {
            const u = (t * 0.32 + i / 6) % 1;
            const y = lead.body.position.y + 0.35 + u * 1.2;
            if (y < place.level - 0.03) bubbles.put(lead.body.position.x + ahead + 0.07 * Math.sin(i * 2.4 + u * 6), y, lead.body.position.z + 0.3, 0.02 + 0.012 * (i % 3), 0, 0, 0);
          }
        }
      }
      bubbles.end();
    },
    dispose() {
      [...roles.splice(0), ...resting.values()].forEach(discard);
      resting.clear();
      mat.dispose();
    },
  };
}

/** Lá súng tròn có khía, mép hơi vểnh. */
export function lilyPad(r: number, notch = 0.42): THREE.BufferGeometry {
  const seg = 48;
  const pos: number[] = [];
  const idx: number[] = [];
  // vành lá dày và bo tròn hẳn: nhìn xa vẫn rộng hơn một điểm ảnh, không thành đường chấm chấm
  const thick = 0.085;
  const us = [0, 0.45, 0.8, 0.9, 0.955, 0.988, 1];
  const rows = us.length - 1;
  const point = (u: number, i: number, side: number) => {
    const a = notch / 2 + (i / seg) * (Math.PI * 2 - notch);
    const edge = 1 - 0.12 * Math.exp(-(((i / seg) * 14) ** 2)) - 0.12 * Math.exp(-(((1 - i / seg) * 14) ** 2));
    const q = r * u * edge;
    const lip = 0.075 * ss(0.78, 1, u) * r;
    return [Math.cos(a) * q, lip + side * thick * 0.5 * Math.sqrt(Math.max(0, 1 - (Math.max(0, u - 0.9) / 0.1) ** 2)) * mix(0.55, 1, ss(0.4, 0.9, u)), Math.sin(a) * q];
  };
  for (const side of [1, -1]) for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) pos.push(...(point(us[j]!, i, side) as [number, number, number]));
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

/** Lá cỏ thon cong nhẹ, ba cạnh: rẻ mà vẫn có khối. */
export function spike(length: number, r: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r * 0.12, r, length, 4, 2, true).translate(0, length / 2, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 0.6 - 0.35 * length * (p.getY(i) / length) ** 2);
  g.computeVertexNormals();
  return g;
}

/** Cỏ nến và lau ven ao, một lưới. `ground`: độ cao đất so với gốc lưới, null = ngoài mép khay; mỗi thân cắm sâu xuống đất và có bụi cỏ ôm chân. */
export function reeds(seed: number, count: number, air: Air, ground: (x: number, z: number) => number | null): THREE.Mesh {
  const r = rng(seed);
  const parts = new Parts();
  const tuftDark = new THREE.Color(0x6f9a3f);
  const tuftLight = new THREE.Color(0xb4cd68);
  for (let i = 0; i < count; i++) {
    const x = (r() - 0.5) * 0.95;
    const z = (r() - 0.5) * 0.5;
    const h = 1.35 + r() * 0.75;
    const lean = (x * 0.35 + (r() - 0.5) * 0.18) * h;
    const foot = ground(x, z);
    if (foot === null) continue;
    const curve = new THREE.CatmullRomCurve3([V(x, foot - 0.12, z), V(x + lean * 0.3, foot + h * 0.5, z), V(x + lean, foot + h, z)]);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + r();
      const [gx, gz] = [x + Math.cos(a) * 0.075, z + Math.sin(a) * 0.075];
      const tall = 0.2 + r() * 0.12;
      const under = ground(gx, gz);
      if (under === null) continue;
      const y = under - 0.03;
      // ngọn ngả ra ngoài, gốc chụm vào thân
      parts.add(spike(tall, 0.03), (q) => tuftDark.clone().lerp(tuftLight, ss(0, 0.24, q.y)), { p: [gx, y, gz], r: [0.25 + r() * 0.3, -a - Math.PI / 2, 0] });
    }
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
  return parts.mesh(airy(craft({ rough: 0.8, grain: 0.14, bump: 0, rim: 0.25 }), air, { sway: { from: 0.2, amount: 0.05 } }), undefined, false);
}
