/** Bốn địa hình đặt trên khay: bờ biển, đồng cỏ, luống vườn cắt đôi, ao cắt đôi. Mỗi nơi chỉ dựng đồ tĩnh và cho biết chỗ của từng vật. */
import * as THREE from "three";
import { Parts, V, clamp, craft, lathe, mix, rng, sph, ss } from "../kit";
import { makeProp } from "../props";
import { Clay } from "../props/clay";
import { blade } from "../props/shapes";
import { airy, airyToy, kept, Swarm, type Air, type Slices } from "./nature-air";
import { makeLand, makeWater, type Ground, type Land, type LandShape } from "./nature-land";
import { makePlant, type Plant } from "./nature-plant";
import { lilyPad, makePerformer, reeds, spike, type Performer } from "./nature-pond";

export interface Spot {
  at: THREE.Vector3;
  /** Bán kính vòng đánh dấu khi đố bé. */
  r: number;
  /** Vật bè ngang thì vòng kéo rộng ra chừng này lần. */
  wide?: number;
  /** Vòng nằm ngửa trên mặt đất. */
  flat?: boolean;
  /** Chính là mặt nước: không đeo vòng, mặt nước tự sáng và gợn sóng trong bầu dục nửa bề [ngang, dọc]. */
  pool?: [number, number];
  /** Vật thật sẽ nhún theo khi bé chạm. */
  body?: THREE.Object3D;
}

export interface Place {
  group: THREE.Group;
  shape: LandShape;
  land: Land;
  water?: ReturnType<typeof makeWater>;
  spots: Record<string, Spot>;
  /** Mặt hứng mưa: đất hoặc nước, cái nào cao hơn. */
  surface(x: number, z: number): number;
  /** Vùng nước bốc hơi. */
  vapor?: { from: THREE.Vector3; spread: [number, number] };
  plant?: Plant;
  performer?: Performer;
  update(t: number, dt: number, mood: { flow: number; wind: number }): void;
}

const SOIL: [number, number, number] = [0x8a5a38, 0x6e4229, 0x54321f];
const GRASS: [number, number] = [0x86ab4c, 0xa7c25c];

const gauss = (x: number, z: number, cx: number, cz: number, rx: number, rz = rx) => Math.exp(-(((x - cx) / rx) ** 2) - ((z - cz) / rz) ** 2);

/** 0 ở giữa, 1 ngay viền khay. */
const rimOf = (x: number, z: number, a: number, b: number, n: number) => (Math.abs(x / a) ** n + Math.abs(z / b) ** n) ** (1 / n);

// ---------------------------------------------------------------- cây cỏ dùng chung

/** Tán cây: vài cục đất hàn liền thành một khối, thân gỗ xoè gốc. Chân ở y = 0. */
function treeGeometry(seed: number, tall: number, tone: [number, number]): THREE.BufferGeometry {
  const r = rng(seed);
  const crown = new Clay(tone[0], 0.16);
  const cy = tall * 0.66;
  const R = tall * 0.29;
  crown.ball([0, cy, 0], R);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + r();
    crown.ball([Math.cos(a) * R * 0.72, cy + (r() - 0.62) * R * 0.75, Math.sin(a) * R * 0.66], R * (0.55 + r() * 0.16), { k: 0.09 });
  }
  crown.ball([(r() - 0.5) * 0.12, cy + R * 0.72, 0], R * 0.66, { k: 0.1 });
  const dark = new THREE.Color(tone[0]);
  const light = new THREE.Color(tone[1]);
  crown.paint((p, n, base) => void base.copy(dark).lerp(light, ss(cy - R, cy + R * 1.3, p.y + n.y * 0.12)));
  const g = crown.geometry(0.06, { cell: 0.115, detail: 1 });
  const parts = new Parts();
  const crownColor = g.attributes.color as THREE.BufferAttribute;
  parts.add(lathe([[0.17, -0.06], [0.1, 0.06], [0.075, tall * 0.24], [0.085, tall * 0.5], [0.0001, tall * 0.56]], 16, true, 3), (p) => new THREE.Color(0x7b4a2c).lerp(new THREE.Color(0xa66b40), ss(0, 0.6, p.y)));
  parts.add(g, 0xffffff);
  const all = parts.geometry();
  // giữ màu đã phun của tán (Parts tô đè một màu)
  const col = all.attributes.color as THREE.BufferAttribute;
  const from = col.count - crownColor.count;
  for (let i = 0; i < crownColor.count; i++) col.setXYZ(from + i, crownColor.getX(i), crownColor.getY(i), crownColor.getZ(i));
  g.dispose();
  return all;
}

const leafMaterial = (air: Air, tall: number) => airy(craft({ rough: 0.88, grain: 0.07, bump: 0, freq: 8, rim: 0.3, rimColor: 0xf2ffb8 }), air, { sway: { from: tall * 0.2, amount: 0.07 } });

function trees(parent: THREE.Group, air: Air, land: Land, spots: [number, number, number, number][], tone: [number, number], seed: number): THREE.InstancedMesh {
  const g = kept(`tree${seed}/${tone.join()}`, () => treeGeometry(seed, 1.7, tone));
  const m = new THREE.InstancedMesh(g, leafMaterial(air, 1.7), spots.length);
  const o = new THREE.Object3D();
  spots.forEach(([x, z, s, turn], i) => {
    o.position.set(x, land.height(x, z) - 0.03, z);
    o.rotation.y = turn;
    o.scale.setScalar(s);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Đầu hoa năm cánh tròn, một khối dẹt liền. */
function daisyHead(R: number): THREE.BufferGeometry {
  const seg = 25;
  const rows: [number, number][] = [[0.02, 0.38], [0.6, 0.42], [1, 0], [0.7, -0.2]];
  const pos: number[] = [];
  const idx: number[] = [];
  rows.forEach(([u, y], j) => {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const q = R * u * (1 - 0.34 * ss(0.3, 1, u) * (1 - Math.abs(Math.cos(a * 2.5)) ** 0.7));
      pos.push(Math.cos(a) * q, y * R * 0.32, Math.sin(a) * q);
      if (j < rows.length - 1) {
        const p = j * seg + i;
        const n = j * seg + ((i + 1) % seg);
        idx.push(p, n, p + seg, n, n + seg, p + seg);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Bụi cỏ ba lá, rải theo chỗ có cỏ. */
function tufts(parent: THREE.Group, air: Air, shape: LandShape, count: number, seed: number, avoid: (x: number, z: number) => boolean, tone: [number, number] = [0x6f9a3f, 0xb4cd68]) {
  const parts = new Parts();
  const dark = new THREE.Color(tone[0]);
  const light = new THREE.Color(tone[1]);
  for (const [r, yaw, s] of [[0.1, 0, 1], [0.55, 2.2, 0.8], [0.5, -2.0, 0.75]] as const)
    parts.add(spike(0.2 * s, 0.024), (p) => dark.clone().lerp(light, ss(0, 0.2, p.y)), { r: [r, yaw, 0] });
  const swarm = new Swarm(parts.geometry(), airy(craft({ rough: 0.85, grain: 0.08, bump: 0, rim: 0.2 }), air, { sway: { from: 0, amount: 0.6 } }), count);
  const r = rng(seed);
  swarm.begin();
  for (let i = 0, n = 0; i < count * 40 && n < count; i++) {
    const x = (r() * 2 - 1) * shape.a;
    const z = (r() * 2 - 1) * shape.b;
    if (rimOf(x, z, shape.a, shape.b, shape.n) > 0.95 || avoid(x, z)) continue;
    const g = shape.ground(x, z);
    if (g.grass < 0.1 || g.path > -0.08 || g.snow > -0.2) continue;
    swarm.put(x, g.height - 0.01, z, 0.75 + r() * 0.65, 0, r() * 6.28, 0);
    n++;
  }
  swarm.end();
  swarm.mesh.receiveShadow = true;
  parent.add(swarm.mesh);
}

const FLOWER_TONES = [0xffffff, 0xf7c548, 0xf08a7a, 0xb79be0];

/** Hoa đồng nội nhỏ, năm cánh. */
function wildflowers(parent: THREE.Group, air: Air, spots: THREE.Vector3[], seed: number) {
  const parts = new Parts().add(new THREE.CylinderGeometry(0.012, 0.016, 0.2, 5, 1, true).translate(0, 0.1, 0), 0x7aa045);
  parts.add(daisyHead(0.105), 0xffffff, { p: [0, 0.21, 0] });
  parts.add(sph(0.036, 8, 5), 0xf2b632, { p: [0, 0.222, 0], s: [1, 0.7, 1] });
  const swarm = new Swarm(parts.geometry(), airy(craft({ rough: 0.8, grain: 0.05, bump: 0, rim: 0.2 }), air, { sway: { from: 0, amount: 0.4 } }), spots.length, true);
  const r = rng(seed);
  const c = new THREE.Color();
  swarm.begin();
  spots.forEach((p, i) => swarm.put(p.x, p.y - 0.01, p.z, 0.95 + r() * 0.5, 0.18, r() * 0.5, 0, c.set(FLOWER_TONES[i % 4]!).lerp(new THREE.Color(0xffffff), 0.3)));
  swarm.end();
  swarm.mesh.receiveShadow = true;
  parent.add(swarm.mesh);
}

/** Đá cuội tròn. [x, y, z, cỡ] */
function pebbles(parent: THREE.Group, air: Air, spots: [number, number, number, number][], seed: number, bare = false) {
  const r = rng(seed);
  const tones = [0xb9b3a6, 0xa39a8c, 0xcfc6b4, 0x8f8a82];
  const parts = new Parts();
  for (const [x, y, z, s] of spots) parts.add(sph(s, 13, 9), tones[Math.floor(r() * 4)]!, { p: [x, y, z], s: [1.15 + r() * 0.3, 0.7 + r() * 0.2, 0.95], r: [0, r() * 3, (r() - 0.5) * 0.3] }, 0.25);
  return parts.mesh(airy(craft({ rough: 0.8, grain: 0.2, rim: 0.2 }), air, { bare }), parent, false);
}

function dressToy(group: THREE.Object3D, material: THREE.Material) {
  group.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry.getAttribute("aFinish")) m.material = material;
  });
}

// ---------------------------------------------------------------- bờ biển

const RIVER: [number, number, number][] = [[1.95, -1.05, 1.95], [1.62, -0.62, 1.62], [1.72, -0.18, 1.42], [1.42, 0.2, 1.3], [0.92, 0.42, 1.2], [0.72, 0.85, 1.1], [0.28, 1.12, 1.01], [-0.25, 1.22, 0.985]];

function riverAt(x: number, z: number): { d: number; u: number; y: number } {
  let best = Infinity;
  let u = 0;
  let y = 0;
  for (let i = 0; i < RIVER_LINE.length - 1; i++) {
    const [ax, az, ay] = RIVER_LINE[i]!;
    const [bx, bz, by] = RIVER_LINE[i + 1]!;
    const dx = bx - ax;
    const dz = bz - az;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) {
      best = d;
      u = (i + t) / (RIVER_LINE.length - 1);
      y = mix(ay, by, t);
    }
  }
  return { d: best, u, y };
}
const RIVER_CURVE = new THREE.CatmullRomCurve3(RIVER.map(([x, z, y]) => V(x, y, z)), false, "centripetal");
const RIVER_LINE = RIVER_CURVE.getPoints(40).map((p): [number, number, number] => [p.x, p.z, p.y]);
const riverWidth = (u: number) => mix(0.1, 0.24, u);

function coastGround(x: number, z: number): Ground {
  const level = 1;
  const shore = (x + 0.18 - 0.34 * z + 0.24 * Math.sin(z * 1.55 + 0.6)) * 0.92;
  let h = level + (shore > 0 ? 0.36 * (1 - Math.exp(-shore * 1.25)) : -0.68 * (1 - Math.exp(shore * 0.95)));
  const rim = rimOf(x, z, 4, 2.45, 3.4);
  const peak = (cx: number, cz: number, H: number, r: number, turn: number) => {
    const a = Math.atan2(z - cz, x - cx);
    const d = Math.hypot(x - cx, z - cz) * (1 + 0.1 * Math.sin(a * 3 + turn) + 0.06 * Math.sin(a * 5 + turn * 2));
    return H * Math.exp(-((d / r) ** 1.55));
  };
  const mountain = (peak(2.45, -1.05, 1.72, 0.86, 1) + peak(1.25, -1.35, 0.98, 0.68, 2.4) + peak(3.3, -0.35, 0.8, 0.62, 0.4)) * ss(1.0, 0.8, rim);
  h += mountain * ss(-0.1, 0.5, shore);
  const river = riverAt(x, z);
  const w = riverWidth(river.u);
  if (shore > -0.5) {
    const bank = river.y + 0.05;
    h = mix(h, bank, ss(0.62, 0.2, river.d) * ss(-0.15, 0.25, shore));
    h -= 0.17 * ss(w + 0.09, w - 0.07, river.d) * ss(-0.3, 0.05, shore);
  }
  const wobble = 0.05 * Math.sin(x * 5 + z * 3) + 0.04 * Math.sin(z * 8 - x * 4);
  return {
    height: h,
    grass: Math.min(shore - 0.42 + wobble, 1.86 + wobble * 2 - h, river.d - w - 0.03),
    path: -1,
    snow: h - 2.2 - wobble * 2.4,
  };
}

function* coast(air: Air, group: THREE.Group): Slices<Place> {
  const shape = SHAPES.coast;
  const land = yield* makeLand(shape, air, { segs: 144, rings: 38 });
  group.add(land.mesh);
  yield;
  const water = makeWater(shape, land, air, { shallow: 0x7fd0cf, deep: 0x2f86a6, clear: 0.5, wall: 0.55 });
  group.add(water.mesh);
  yield;

  // sông: dải nước nằm trong lòng máng, vân chảy từ núi ra biển
  const flow = { value: 0 };
  const N = 70;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const p = RIVER_CURVE.getPoint(u);
    const t = RIVER_CURVE.getTangent(u);
    const l = Math.hypot(t.x, t.z);
    const w = riverWidth(u) + 0.06;
    for (let k = 0; k <= 4; k++) {
      const s = (k / 4) * 2 - 1;
      pos.push(p.x - (t.z / l) * w * s, p.y - 0.035 + 0.02 * (1 - s * s), p.z + (t.x / l) * w * s);
      uv.push(s, u);
      if (i < N && k < 4) {
        const a = i * 5 + k;
        idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6);
      }
    }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  rg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  rg.setIndex(idx);
  rg.computeVertexNormals();
  const river = new THREE.Mesh(
    rg,
    airy(craft({ vc: false, rough: 0.16, grain: 0, bump: 0, rim: 0.15, env: 1.4, side: THREE.DoubleSide }), air, {
      bare: true,
      extra: {
        key: "river",
        uniforms: { uFlow: flow },
        vertexHead: "varying vec2 vRiver;",
        vertex: "vRiver = uv;",
        head: "varying vec2 vRiver; uniform float uFlow;",
        color: `float run = vRiver.y * 26. - uFlow;
float streak = smoothstep(.55, .95, sin(run + sin(vRiver.x * 4. + vRiver.y * 9.) * 1.3) * .5 + .5) * smoothstep(1., .5, abs(vRiver.x + .3 * sin(vRiver.y * 31.)));
diffuseColor.rgb *= mix(vec3(.22, .56, .68), vec3(.8, .94, .95), streak * .75);
diffuseColor.a = smoothstep(1., .93, vRiver.y);`,
      },
    }),
  );
  (river.material as THREE.MeshStandardMaterial).transparent = true;
  river.receiveShadow = true;
  river.renderOrder = 2;
  group.add(river);
  yield;

  trees(group, air, land, [[3.05, 0.42, 0.86, 0], [3.42, 0.95, 0.62, 2], [0.72, -0.35, 0.62, 1.2], [0.42, -1.45, 0.72, 4]], [0x5f8f3f, 0x9fc257], 41);
  yield;
  const at = (x: number, z: number, dy = 0) => V(x, land.height(x, z) + dy, z);
  tufts(group, air, shape, 90, 4, (x, z) => Math.hypot(x - 2.1, z - 1.2) < 0.7);
  yield;
  wildflowers(group, air, ([[1.15, 1.75], [1.5, 2.0], [3.35, 1.6], [0.95, 0.05], [3.0, 1.95], [1.25, 1.35]] as const).map(([x, z]) => at(x, z)), 2);
  pebbles(group, air, ([[-0.32, 0.25, 0.09], [-0.12, 0.42, 0.06], [0.45, 1.95, 0.08], [-0.75, -1.35, 0.1], [-0.6, -1.12, 0.06]] as const).map(([x, z, s]) => [x, land.height(x, z) + s * 0.25, z, s]), 7);
  yield;

  const toy = airyToy(air);
  const house = makeProp("house", { size: 0.98, detail: 0.5 });
  dressToy(house.group, toy);
  house.group.position.copy(at(2.2, 1.2, -0.04));
  house.group.rotation.y = -0.35;
  group.add(house.group);
  yield;
  const boat = makeProp("boat", { size: 1.12, detail: 0.5 });
  dressToy(boat.group, toy);
  const float = new THREE.Group();
  float.add(boat.group);
  float.position.set(BOAT.x, BOAT.y, BOAT.z);
  float.rotation.y = 0.35;
  group.add(float);
  yield;

  const surface = (x: number, z: number) => Math.max(1, land.height(x, z));
  return {
    group,
    shape,
    land,
    water,
    surface,
    vapor: { from: V(-1.85, 1.02, 0.1), spread: [0.85, 0.8] },
    spots: {
      sea: { at: V(-1.22, 1.04, 1.24), r: 0.62, wide: 1.6, flat: true, pool: [1.02, 0.7] },
      river: { at: V(1.15, 1.36, 0.36), r: 0.5, flat: true },
      mountain: { at: V(2.45, 2.4, -1), r: 0.7 },
      tree: { at: at(3.1, 0.45, 0.95), r: 0.6 },
      house: { at: at(2.2, 1.2, 0.45), r: 0.62, body: house.group },
      boat: { at: V(BOAT.x, 1.42, BOAT.z), r: 0.68, body: float },
    },
    update(t, dt, mood) {
      flow.value += dt * mix(1.2, 9, mood.flow);
      float.position.y = BOAT.y + 0.015 * Math.sin(t * 1.3);
      float.rotation.z = 0.035 * Math.sin(t * 1.1) + 0.07 * mood.wind * Math.sin(t * 2.6) - 0.06 * mood.wind;
      float.rotation.x = 0.03 * Math.sin(t * 0.8 + 1);
    },
  };
}

// ---------------------------------------------------------------- đồng cỏ

/** Sàn thuyền cao hơn mặt nước cả lúc chòng chành thấp nhất, nước không bao giờ cắt qua lòng thuyền. */
const BOAT = { x: -2.92, y: 0.905, z: 0.78 };

const PATH: [number, number][] = [[-1.0, 2.5], [-0.75, 1.75], [-0.15, 1.2], [0.75, 0.95], [1.25, 0.45], [1.05, -0.1], [1.35, -0.6]];
const PATH_LINE = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => V(x, 0, z))).getPoints(30);

function meadowGround(x: number, z: number): Ground {
  let h = 1.0 + 0.05 * Math.sin(x * 1.7 + z) + 0.95 * gauss(x, z, -2.05, -1.35, 1.35, 1.1) + 1.25 * gauss(x, z, 1.7, -1.5, 1.55, 1.05) + 0.3 * gauss(x, z, 3.2, 0.3, 1, 1);
  h = mix(h, 1, 0.55 * ss(0.82, 1, rimOf(x, z, 4, 2.45, 3.4)));
  let d = Infinity;
  for (const p of PATH_LINE) d = Math.min(d, Math.hypot(p.x - x, p.z - z));
  const w = mix(0.3, 0.1, ss(2.4, -0.6, z));
  h -= 0.03 * ss(w + 0.05, w - 0.05, d);
  return { height: h, grass: 1, path: w - d, snow: -1 };
}

function* meadow(air: Air, group: THREE.Group): Slices<Place> {
  const shape = SHAPES.meadow;
  const land = yield* makeLand(shape, air, { segs: 108, rings: 21 });
  group.add(land.mesh);
  yield;
  const at = (x: number, z: number, dy = 0) => V(x, land.height(x, z) + dy, z);
  trees(group, air, land, [[0.42, -0.7, 0.92, 0], [3.3, -0.25, 0.58, 2], [-0.8, -1.3, 0.56, 4]], [0x5f8f3f, 0xa6c75a], 41);
  yield;
  const r = rng(9);
  const spots: THREE.Vector3[] = [];
  for (let i = 0; i < 600 && spots.length < 21; i++) {
    const x = (r() * 2 - 1) * 3.7;
    const z = (r() * 2 - 0.7) * 1.9;
    if (rimOf(x, z, 4, 2.45, 3.4) > 0.93 || meadowGround(x, z).path > -0.12 || Math.hypot(x + 2.25, z - 1.05) < 0.4 || Math.hypot(x - 2.3, z - 1.3) < 0.7) continue;
    if (spots.every((p) => Math.hypot(p.x - x, p.z - z) > 0.36)) spots.push(at(x, z));
  }
  wildflowers(group, air, spots, 2);
  yield;
  tufts(group, air, shape, 60, 4, (x, z) => Math.hypot(x - 2.3, z - 1.3) < 0.55);
  yield;
  const toy = airyToy(air);
  const rabbit = makeProp("rabbit", { size: 0.86, detail: 0.5 });
  dressToy(rabbit.group, toy);
  rabbit.group.position.copy(at(2.3, 1.3, -0.02));
  rabbit.group.rotation.y = -0.45;
  group.add(rabbit.group);
  yield;
  // bông hoa to cho bé chạm
  const flower = new THREE.Group();
  const tone = [new THREE.Color(0xe8604a), new THREE.Color(0xf99a80)] as const;
  const parts = new Parts();
  parts.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.03, 0), V(0.03, 0.3, 0), V(0, 0.62, 0.02)]), 14, 0.036, 9, false), 0x7aa045);
  for (let i = 0; i < 7; i++) parts.add(blade({ length: 0.27, width: 0.1, thick: 0.026, bend: -0.2, cup: 0.4, belly: 0.62, nu: 5, nv: 9 }), (p) => tone[0].clone().lerp(tone[1], ss(0.05, 0.26, p.y)), { p: [0, 0.64, 0.04], r: [0.2, 0, (i / 7) * Math.PI * 2] });
  parts.add(sph(0.1, 18, 12), 0xf4bd3a, { p: [0, 0.64, 0.09], s: [1, 1, 0.6] });
  for (const d of [-1, 1]) parts.add(blade({ length: 0.34, width: 0.08, thick: 0.02, bend: 0.4, cup: 0.3 }), 0x86b04c, { p: [0.02, 0.14, 0], r: [0.3, d * 1.3, d * -0.7] });
  parts.mesh(airy(craft({ rough: 0.7, grain: 0.1, bump: 0, rim: 0.3 }), air, { sway: { from: 0, amount: 0.12 } }), flower);
  flower.position.copy(at(-2.25, 1.05));
  flower.scale.setScalar(1.15);
  group.add(flower);
  yield;
  return {
    group,
    shape,
    land,
    surface: land.height,
    spots: {
      tree: { at: at(0.42, -0.7, 1.06), r: 0.74 },
      flower: { at: flower.position.clone().add(V(0, 0.7, 0)), r: 0.48, body: flower },
    },
    update() {},
  };
}

// ---------------------------------------------------------------- luống vườn cắt đôi

/** Hõm đất quanh gốc cây, mở ra mép trước. */
const BOWL: [number, number, number, number] = [0.02, 0.03, 0.5, 0.36];

function gardenGround(x: number, z: number): Ground {
  const dip = 0.1 * ss(1, 0.35, Math.hypot((x - BOWL[0]) / BOWL[2], (SHAPES.garden.b - z - BOWL[1]) / BOWL[3]));
  const h = -dip + 1.78 + 0.04 * Math.sin(x * 2.1 + 1) + 0.03 * Math.sin(z * 3 + x) + 0.16 * gauss(x, z, -2.6, -1.1, 1.2, 0.8) + 0.12 * gauss(x, z, 2.7, -0.9, 1, 0.8);
  return { height: h, grass: 1, path: -1, snow: -1 };
}

/** Giun đất ló đầu khỏi hang: chỉ nặn khúc nhìn thấy, cả con thì bàn khựng gần một phần tư giây. */
function makeWorm(air: Air): THREE.Group {
  const worm = new THREE.Group();
  const line = new THREE.CatmullRomCurve3([V(0.13, -0.05, -0.14), V(0.1, -0.05, -0.03), V(0.045, -0.015, 0.07), V(-0.005, 0.11, 0.11), V(-0.02, 0.26, 0.09)]);
  const skin = new THREE.Color(0xe39a86);
  const fold = new THREE.Color(0xc87766);
  // khúc còn trong hang chìm vào bóng tối
  const shade = new THREE.Color(0x2a140c);
  const parts = new Parts()
    .add(new THREE.TubeGeometry(line, 26, 0.074, 18, false), (p) => skin.clone().lerp(fold, 0.5 * ss(0.5, 0.95, Math.sin((p.y - p.z) * 58)) * ss(0.2, 0.15, p.y)).lerp(shade, ss(0.075, -0.03, p.z) * ss(0.05, 0.0, p.y)))
    .add(sph(0.086, 26, 18), skin.getHex(), { p: [-0.02, 0.27, 0.09] });
  // khuôn mặt đi theo cái đầu
  const up = 0.02;
  const out = 0.04;
  for (const s of [-1, 1]) {
    parts.add(sph(0.02, 12, 9), 0x2a1a16, { p: [-0.02 + s * 0.036, 0.272 + up, 0.124 + out] });
    parts.add(sph(0.0065, 8, 6), 0xffffff, { p: [-0.027 + s * 0.036, 0.281 + up, 0.142 + out] });
    parts.add(sph(0.02, 12, 8), 0xf07f70, { p: [-0.02 + s * 0.058, 0.234 + up, 0.108 + out], s: [1, 0.75, 0.5] });
  }
  const smile = new THREE.CatmullRomCurve3([-0.02, 0, 0.02].map((x) => V(-0.02 + x, 0.229 + up + 18 * x * x, 0.134 + out)));
  parts.add(new THREE.TubeGeometry(smile, 8, 0.0045, 6, false), 0x5a2a22);
  parts.mesh(airy(craft({ rough: 0.6, grain: 0.05, bump: 0, rim: 0.3 }), air, { bare: true }), worm);
  return worm;
}

/** Miệng hang: vành đất đùn tròn, lòng tối dần vào trong; thân giun chui thẳng ra từ chỗ tối nhất. */
function makeBurrow(air: Air): THREE.Mesh {
  const seg = 56;
  // [bán kính, độ nhô, độ sáng] từ giữa hang ra tới chân vành, chân vành chìm vào vách
  const rows: [number, number, number][] = [[0.004, -0.012, 0], [0.09, -0.01, 0.02], [0.135, 0.0, 0.16], [0.16, 0.03, 0.5], [0.185, 0.055, 0.85], [0.215, 0.055, 1], [0.245, 0.03, 0.95], [0.275, -0.03, 0.8]];
  const deep = new THREE.Color(0x1c0d07);
  const soil = new THREE.Color(0x7c4b2e);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  rows.forEach(([q, z, lit], j) => {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const lump = j < 3 ? 1 : 1 + 0.035 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7 + 2.4);
      pos.push(0.02 + Math.cos(a) * q * 1.12 * lump, -0.01 + Math.sin(a) * q * 0.92 * lump, z * (j < 3 ? 1 : 1 + 0.08 * Math.sin(a * 6)));
      c.copy(deep).lerp(soil, lit);
      col.push(c.r, c.g, c.b);
      if (j === rows.length - 1) continue;
      const [p, n] = [j * seg + i, j * seg + ((i + 1) % seg)];
      idx.push(p, p + seg, n, n, p + seg, n + seg);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, airy(craft({ rough: 0.95, grain: 0.2, bump: 0, rim: 0.1 }), air, { bare: true }));
  m.receiveShadow = true;
  return m;
}

function* garden(air: Air, group: THREE.Group): Slices<Place> {
  const shape = SHAPES.garden;
  const land = yield* makeLand(shape, air, { segs: 144, rings: 20, rows: 8 });
  group.add(land.mesh);
  yield;
  const at = (x: number, z: number, dy = 0) => V(x, land.height(x, z) + dy, z);

  // hàng rào gỗ sơn kem phía sau
  const fence = new Parts();
  const wood = 0xf1e3c6;
  const picket = new THREE.Shape();
  picket.moveTo(-0.11, 0).lineTo(0.11, 0).lineTo(0.11, 0.62).quadraticCurveTo(0.11, 0.8, 0, 0.84).quadraticCurveTo(-0.11, 0.8, -0.11, 0.62).closePath();
  const plank = new THREE.ExtrudeGeometry(picket, { depth: 0.05, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 3, curveSegments: 8 });
  for (let i = 0; i < 11; i++) {
    const x = -2.95 + i * 0.59;
    fence.add(plank, wood, { p: [x, land.height(x, -1.42) - 0.05, -1.42], r: [0, 0, (i % 3) * 0.02 - 0.02] }, 0.2);
  }
  for (const y of [0.24, 0.52]) fence.add(new THREE.CapsuleGeometry(0.035, 6.1, 5, 10).rotateZ(Math.PI / 2), 0xe2cfa8, { p: [0, 1.82 + y, -1.47] });
  fence.mesh(airy(craft({ rough: 0.7, grain: 0.14, rim: 0.2 }), air), group);
  yield;

  // sỏi và một bạn giun trong vách đất
  const wallZ = (x: number) => shape.b * (1 - (Math.abs(x) / shape.a) ** shape.n) ** (1 / shape.n);
  pebbles(group, air, ([[-2.55, 0.78, 0.13], [-1.75, 0.5, 0.1], [2.1, 0.62, 0.15], [2.75, 1.05, 0.1], [1.55, 0.42, 0.08], [-2.95, 1.2, 0.08], [-1.15, 0.38, 0.06], [3.0, 0.55, 0.07]] as const).map(([x, y, s]) => [x, y, wallZ(x) - s * 0.35, s]), 5, true);
  yield;
  const worm = makeWorm(air);
  worm.position.set(1.95, 1.12, wallZ(1.95) + 0.02);
  worm.rotation.y = 0.08;
  worm.scale.setScalar(1.15);
  worm.add(makeBurrow(air));
  group.add(worm);
  yield;

  tufts(group, air, shape, 90, 4, (x, z) => Math.abs(x) < 0.5 && z > 1.3);
  yield;
  wildflowers(group, air, ([[-2.9, 0.9], [-2.3, 1.45], [2.4, 1.35], [3.0, 0.7], [-1.6, 0.3], [1.7, -0.5], [-2.6, -0.4], [2.9, -0.6], [1.35, 1.5]] as const).map(([x, z]) => at(x, z)), 2);

  yield;

  const plant = yield* makePlant(air, land.height(0, 1.9), wallZ(0));
  // chưa gieo hạt: thu hết về không trước khi vào cảnh
  plant.update(-1, 0, 0, false);
  group.add(plant.group);
  yield;
  return {
    group,
    shape,
    land,
    surface: land.height,
    plant,
    spots: {
      seed: { at: plant.at.seed, r: 0.36 },
      root: { at: plant.at.root, r: 0.43, wide: 2.42 },
      plant: { at: plant.at.plant.clone().add(V(0, 0.42, 0)), r: 1.2 },
      flower: { at: plant.at.flower, r: 0.42 },
      fruit: { at: plant.at.fruit, r: 0.4 },
    },
    update() {},
  };
}

// ---------------------------------------------------------------- ao cắt đôi

const POND_LEVEL = 1.95;

/** Khóm cỏ nến: x, z, hạt giống, số thân. */
const REEDS: [number, number, number, number][] = [[-3.02, 0.0, 3, 7], [3.12, 0.4, 8, 5], [-2.35, -1.05, 5, 5]];

function pondGround(x: number, z: number): Ground {
  const d = Math.sqrt((x / 3.42) ** 2 + ((z - 1.9) / 3.25) ** 2) + 0.03 * Math.sin(x * 2.3 + z * 1.7);
  const f = ss(1.02, 0.6, d);
  const bank = POND_LEVEL + 0.26 + 0.05 * Math.sin(x * 1.9) + 0.24 * gauss(x, z, -3, -1.6, 1.2, 0.8) + 0.2 * gauss(x, z, 2.9, -1.7, 1.1, 0.8);
  const bed = 0.5 + 0.07 * Math.sin(x * 2.1) * Math.sin(z * 2.6);
  const h = mix(bank, bed, f);
  return { height: h, grass: h - POND_LEVEL - 0.05 + 0.02 * Math.sin(x * 7 + z * 5), path: -1, snow: -1 };
}

function* pond(air: Air, group: THREE.Group): Slices<Place> {
  const shape = SHAPES.pond;
  const land = yield* makeLand(shape, air, { segs: 112, rings: 24, rows: 6 });
  const water = makeWater(shape, land, air, { shallow: 0xb4e6f2, deep: 0x4db4dc, clear: 0.08, wall: 0.24 });
  group.add(land.mesh, water.mesh);
  yield;
  const at = (x: number, z: number, dy = 0) => V(x, land.height(x, z) + dy, z);

  const pads = new Parts();
  const inner = new THREE.Color(0xa9c95c);
  const outer = new THREE.Color(0x5f9a4c);
  const list: [number, number, number, number][] = [[1.55, 0.95, 0.98, 2.3], [2.35, -0.42, 0.42, 0.4], [-1.1, -0.65, 0.5, 4.2], [-1.75, -0.2, 0.34, 1.2], [0.45, -0.75, 0.36, 5.4]];
  for (const [x, z, r, turn] of list) pads.add(lilyPad(r), (p) => inner.clone().lerp(outer, ss(0.05, 0.95, Math.hypot(p.x, p.z) / r) * (0.75 + 0.25 * Math.sin(Math.atan2(p.z, p.x) * 11))), { p: [x, POND_LEVEL + 0.012, z], r: [0, turn, 0] });
  const padMesh = pads.mesh(airy(craft({ rough: 0.55, grain: 0.12, bump: 0.002, rim: 0.25 }), air), group);
  padMesh.renderOrder = 0;
  yield;

  // hoa súng
  const lotus = new Parts();
  const p0 = new THREE.Color(0xf07f9c);
  const p1 = new THREE.Color(0xffdfe4);
  for (const [n, tilt, len, off] of [[8, 1.05, 0.34, 0], [7, 0.62, 0.32, 0.4], [5, 0.25, 0.27, 0.2]] as const)
    for (let i = 0; i < n; i++) lotus.add(blade({ length: len, width: 0.095, thick: 0.026, bend: -0.35, cup: 0.7, belly: 0.5, nu: 5, nv: 9 }), (p) => p1.clone().lerp(p0, ss(0.08, len, p.y)), { r: [tilt, 0, 0], p: [0, 0, 0] }), (lotus.list[lotus.list.length - 1] as THREE.BufferGeometry).rotateY((i / n) * Math.PI * 2 + off);
  lotus.add(sph(0.075, 14, 10), 0xf6c23e, { p: [0, 0.09, 0], s: [1, 0.8, 1] });
  const flower = lotus.mesh(airy(craft({ rough: 0.7, grain: 0.06, bump: 0, rim: 0.35 }), air), group);
  flower.position.set(-1.1, POND_LEVEL + 0.06, -0.65);
  yield;

  for (const [x, z, seed, n] of REEDS) {
    const y = land.height(x, z);
    const m = reeds(seed, n, air, (dx, dz) => (rimOf(x + dx, z + dz, shape.a, shape.b, shape.n) > 0.95 ? null : land.height(x + dx, z + dz) - y));
    m.position.set(x, y, z);
    group.add(m);
  }
  yield;

  // rong và sỏi dưới đáy
  const weed = new Parts();
  const r = rng(31);
  const w0 = new THREE.Color(0x3f7a4a);
  const w1 = new THREE.Color(0x86b85a);
  // hai khóm trên đáy PHẲNG (không trên bờ dốc): lá chụm một gốc rồi xoè ra, gốc vùi trong ụ cát
  const sand = new THREE.Color(0xe6d3a4);
  const damp = new THREE.Color(0x9fb39a);
  for (const [cx, cz, n, tall] of [[1.72, 1.5, 7, 0.95], [-1.98, 1.5, 6, 0.72]] as const) {
    const bed = land.height(cx, cz);
    weed.add(sph(1, 26, 14), (p) => damp.clone().lerp(sand, ss(0.3, 0.85, Math.hypot(p.x, p.z))), { p: [cx, bed - 0.03, cz], s: [0.3, 0.12, 0.22] });
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1)) * 2 - 1;
      const x = cx + u * 0.11;
      const z = cz + (i % 2 ? 0.05 : -0.05);
      const length = tall * (1 - 0.35 * u * u) * (0.85 + r() * 0.25);
      weed.add(blade({ length, width: 0.058, thick: 0.024, bend: (r() - 0.5) * 0.5, belly: 0.4, nu: 3, nv: 12 }), (p) => w0.clone().lerp(w1, ss(0, 0.9, p.y)), { p: [x, bed - 0.02, z], r: [0, (r() - 0.5) * 0.9, -u * 0.42] });
    }
  }
  weed.mesh(airy(craft({ rough: 0.7, grain: 0.1, bump: 0, rim: 0.2 }), air, { bare: true, sway: { from: 0.55, amount: 0.3 } }), group);
  yield;
  pebbles(group, air, ([[-1.6, 1.75, 0.16], [-1.25, 1.95, 0.1], [0.9, 1.9, 0.13], [1.3, 1.62, 0.16], [2.0, 1.85, 0.08], [-0.35, 1.2, 0.09], [-2.0, 1.95, 0.07], [0.2, 1.98, 0.06]] as const).map(([x, z, s]) => [x, land.height(x, z) + s * 0.35, z, s]), 5, true);

  tufts(group, air, shape, 45, 4, (x, z) => land.height(x, z) < POND_LEVEL + 0.1);
  yield;
  wildflowers(group, air, ([[-3.2, -1.2], [-1.4, -1.85], [0.4, -1.95], [1.6, -1.85], [3.2, -1.1], [3.35, 0.1], [-3.4, 0.9]] as const).map(([x, z]) => at(x, z)), 2);

  const performer = makePerformer(air, { level: POND_LEVEL, pad: V(1.55, POND_LEVEL + 0.03, 0.95), open: V(-0.35, 1.3, 1.45), nest: V(-0.5, 1.22, 1.5), bottom: land.height });
  group.add(performer.group);
  yield;
  return {
    group,
    shape,
    land,
    water,
    performer,
    surface: (x, z) => Math.max(POND_LEVEL, land.height(x, z)),
    vapor: { from: V(-0.1, POND_LEVEL + 0.02, 0.3), spread: [1.6, 0.9] },
    spots: {
      water: { at: V(-0.75, POND_LEVEL + 0.04, 0.85), r: 0.62, wide: 1.5, flat: true, pool: [1.0, 0.6] },
      lily: { at: V(1.55, POND_LEVEL + 0.08, 0.95), r: 1.1, flat: true },
    },
    update() {},
  };
}

/** Dáng khay của từng nơi: biết ngay từ đầu để đặt máy quay, dù đất còn đang nặn. */
export const SHAPES = {
  coast: { a: 4, b: 2.45, n: 3.4, level: 1, ground: coastGround, colors: { grass: GRASS, bare: 0xe9cd94, path: 0xe0bd84, rock: 0xa3968a, soil: SOIL } },
  meadow: { a: 4, b: 2.45, n: 3.4, ground: meadowGround, colors: { grass: GRASS, bare: 0xb98a58, path: 0xe2c08a, rock: 0xa3968a, soil: SOIL } },
  garden: { a: 3.7, b: 2.1, n: 4.6, bowl: BOWL, ground: gardenGround, colors: { grass: GRASS, bare: 0x8a5a38, path: 0x7a4c2e, rock: 0xa3968a, soil: [0x8d5b38, 0x70442a, 0x553220] } },
  pond: { a: 3.8, b: 2.3, n: 4, level: POND_LEVEL, ground: pondGround, shades: REEDS.map(([x, z]): [number, number, number, number] => [x + 0.2, z - 0.05, 0.75, 0.32]), colors: { grass: GRASS, bare: 0xf0dcb0, path: 0xe0bd84, rock: 0xe2c896, soil: SOIL } },
} satisfies Record<string, LandShape>;

/** Mỗi hàm bỏ đồ vào `group` theo từng lát; lát nào xong là có thể hiện lên bàn ngay. */
export const LANDS = { coast, meadow, garden, pond } as const;
