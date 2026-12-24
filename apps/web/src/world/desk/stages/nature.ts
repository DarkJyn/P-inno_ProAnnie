/**
 * Sân khấu "thiên nhiên": một tiểu cảnh đất nặn trên khay gỗ, trên đó mưa, ngày đêm, cây lớn, vòng đời con ếch
 * và Mặt Trời – Trái Đất – Mặt Trăng diễn ra thật. Logic từng nhịp ở nature-plan.ts, hình ở các file nature-*.ts.
 */
import * as THREE from "three";
import type { NatureStage, StageScript } from "@proannie/edukit/stage";
import { DIORAMA_TARGETS } from "../../../../../../packages/edukit/src/diorama/vocab";
import { Parts, V, clamp, contact, craft, disposeTree, mix, ss } from "../kit";
import type { DeskLayout, DeskSet, DeskSetContext, DeskStaging, DeskTouchable } from "../set";
import type { DeskShot } from "../types";
import { ASKED, airy, createAir, type Air, type Slices } from "./nature-air";
import { Workshop } from "./nature-build";
import { makeBolt, makePrism, makeRain, makeSnow, makeSparkles, makeVapor, makeWind } from "./nature-fx";
import { makeTray, trayMaterial, type LandShape } from "./nature-land";
import { LANDS, SHAPES, type Place, type Spot } from "./nature-places";
import { BEAT_S, CATCH_UP_S, askAfter, moodAt, type Mood, type MoodKey, type Scene } from "./nature-plan";
import { HOOP, makeBeam, makeCloud, makeHoop, makeMoon, makeNight, makeRainbow, makeStars, makeSun, onHoop, starSpots } from "./nature-sky";
import { SPACE, makeSpace, type Space } from "./nature-space";
import { propParts } from "../props";
import { stageMaterials, type StageMaterials } from "./common";
import { framing } from "./director";
import { QuizRow } from "./quiz";
import { Reel } from "./reel";

type StageShot = Extract<DeskShot, { type: "stage" }>;
type NatureScript = StageScript & NatureStage;

interface Layout {
  center: THREE.Vector3;
  annie: { at: THREE.Vector3; yaw: number; scale: number };
  pitch: number;
  /** Hàng vật đáp án: cách mép khay bao xa, nhìn dốc bao nhiêu để không che cảnh. */
  quizGap: number;
  quizPitch: number;
  /** Máy dọc: Annie đứng trước khay, nên khi bày hàng đáp án thì bạn ấy lùi về phía bé chừng này để không che. */
  quizStep: number;
}
const LAYOUTS: Record<DeskLayout, Layout> = {
  wide: { center: V(1.75, 0, -0.2), annie: { at: V(-4.25, 0, 1.0), yaw: 0.3, scale: 1.0 }, pitch: 0.29, quizGap: 2.9, quizPitch: 0.5, quizStep: 0 },
  tall: { center: V(0, 0, -1), annie: { at: V(-1.9, 0, 9.4), yaw: 0.22, scale: 0.7 }, pitch: 0.5, quizGap: 3.4, quizPitch: 0.54, quizStep: 2.9 },
  slim: { center: V(0, 0, -1), annie: { at: V(-1.5, 0, 11.4), yaw: 0.2, scale: 0.86 }, pitch: 0.5, quizGap: 3.4, quizPitch: 0.54, quizStep: 2.6 },
};

/** Tốc độ về đích của từng yếu tố (1/giây); vắng mặt = 2,2. */
const RATE: Partial<Record<MoodKey, number>> = { sunDeg: 1.25, moonDeg: 1.25, night: 1.5, warm: 1.4, cloud: 2.4, cloudX: 1.1, dark: 1.1, cover: 0.55, bow: 0.95, rain: 2.6, vapor: 1.8, prism: 3 };
/** Cây lớn đều tay chứ không vọt lên rồi chậm dần: giai đoạn / giây. */
const PLANT_SPEED = 0.42;
const POINT_S = 3.2;
/** Độ dày của mưa trong lúc bé nghĩ. */
const QUIZ_RAIN = 0.45;
/** Chọn sai: vòng lắc đầu chừng này giây rồi cất đi cho bé xem lại. */
const SHAKE_S = 0.6;
/** Chờ ứng dụng lùi nhịp để diễn lại tối đa chừng này; đang diễn mà nhịp đứng yên quá lâu thì cũng thôi. */
const REPLAY_WAIT_S = 2.5;
const REPLAY_LOST_S = 9;
const SHOWN: Record<string, MoodKey> = { steam: "vapor", rain: "rain", snow: "snow", cloud: "cloud", rainbow: "bow" };

class Ease {
  goal: number;
  wait = 0;
  constructor(
    public x: number,
    public rate: number,
    private linear = false,
  ) {
    this.goal = x;
  }
  step(dt: number, still: boolean): void {
    if (still) {
      this.x = this.goal;
      return;
    }
    if (this.wait > 0) {
      this.wait -= dt;
      return;
    }
    if (this.linear) this.x += clamp(this.goal - this.x, -this.rate * dt, this.rate * dt);
    else this.x += (this.goal - this.x) * (1 - Math.exp(-this.rate * dt));
  }
}

/** Lá sen che mưa: Annie cầm cuống, tán lá trùm trên đầu. Gốc ở lòng bàn tay. */
function lotusUmbrella(): THREE.Group {
  const group = new THREE.Group();
  const parts = new Parts();
  const top = V(-0.9, 3.88, -0.12);
  const curve = new THREE.CatmullRomCurve3([V(0, -0.35, 0), V(0.06, 0.8, 0.02), V(0.1, 2.1, -0.02), V(-0.1, 3.22, -0.08), top.clone().add(V(0, -0.03, 0))]);
  parts.add(new THREE.TubeGeometry(curve, 24, 0.062, 9, false), 0x7f9f48);
  parts.add(new THREE.SphereGeometry(0.075, 14, 10), 0x7f9f48, { p: [0, -0.35, 0] });
  const seg = 72;
  const rows = 9;
  const R = 1.5;
  const pos: number[] = [];
  const idx: number[] = [];
  const at = (u: number, a: number, under: boolean): [number, number, number] => {
    const frill = 0.075 * Math.sin(a * 9 + 0.6) + 0.05 * Math.sin(a * 5);
    const r = R * u * (1 + 0.035 * Math.sin(a * 9) * u);
    const y = -0.42 * u * u + frill * ss(0.45, 1, u) - 0.02 * Math.cos(a * 18) * ss(0.05, 0.4, u) * (1 - 0.4 * u) + (under ? -0.055 * Math.sqrt(Math.max(0, 1 - u ** 10)) : 0);
    return [r * Math.cos(a), y, r * Math.sin(a) * 0.94];
  };
  for (const under of [false, true]) for (let j = 0; j <= rows; j++) for (let i = 0; i < seg; i++) pos.push(...at(Math.max(0.002, j / rows), (i / seg) * Math.PI * 2, under));
  const N = (rows + 1) * seg;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < seg; i++) {
      const a = j * seg + i;
      const b = j * seg + ((i + 1) % seg);
      idx.push(a, b, a + seg, b, b + seg, a + seg);
      idx.push(N + a, N + a + seg, N + b, N + b, N + a + seg, N + b + seg);
    }
  for (let i = 0; i < seg; i++) {
    const a = rows * seg + i;
    const b = rows * seg + ((i + 1) % seg);
    idx.push(a, b, N + a, b, N + b, N + a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const deep = new THREE.Color(0x5b9446);
  const pale = new THREE.Color(0xa9cc62);
  parts.add(g, (p) => {
    const a = Math.atan2(p.z, p.x);
    const u = Math.hypot(p.x, p.z) / R;
    const vein = ss(0.93, 1, Math.cos(a * 18)) * ss(0.02, 0.2, u) * (1 - 0.6 * u);
    return deep.clone().lerp(pale, clamp(0.25 + 0.4 * (1 - u) + 0.55 * vein + 0.25 * ss(0.92, 1, u)));
  }, { p: top.toArray() as [number, number, number], r: [0.12, 0, 0.1] });
  parts.mesh(craft({ rough: 0.62, grain: 0.12, bump: 0.002, rim: 0.3, rimColor: 0xeaffb0 }), group);
  return group;
}

/**
 * Chọn tối đa ba vật để khoanh: luôn giữ đáp án đúng, các vật còn lại lấy bộ cách xa nhau nhất.
 * `at` là vị trí trên mặt phẳng nhìn, `r` nửa bề [ngang, cao] của vòng.
 */
export function clearest<T extends { correct: boolean; at: [number, number]; r: [number, number] }>(all: T[]): T[] {
  if (all.length <= ASKED) return all;
  const gap = (p: T, q: T) => Math.max(Math.abs(p.at[0] - q.at[0]) - p.r[0] - q.r[0], Math.abs(p.at[1] - q.at[1]) - p.r[1] - q.r[1]);
  const right = all.find((c) => c.correct) ?? all[0]!;
  const rest = all.filter((c) => c !== right);
  let best = rest.slice(0, ASKED - 1);
  let room = -Infinity;
  for (let i = 0; i < rest.length; i++)
    for (let j = i + 1; j < rest.length; j++) {
      const least = Math.min(gap(right, rest[i]!), gap(right, rest[j]!), gap(rest[i]!, rest[j]!));
      // gần như nhau thì giữ bộ đứng trước
      if (least > room + 0.15) {
        room = least;
        best = [rest[i]!, rest[j]!];
      }
    }
  return all.filter((c) => c === right || best.includes(c));
}

/** Độ vuông của vòng: 2 = bầu dục, nhỉnh hơn một chút thì ôm vật bè ngang gọn hơn mà vẫn tròn. */
const HOOP_N = 2.5;
/** Lề giữa vật và giữa thân vòng, theo nửa bề cao của vật. */
const HOOP_ROOM = 0.2;

/**
 * Vòng nhỏ nhất ôm trọn các điểm (nhìn từ `eye`; null = nhìn thẳng) khi vòng nằm ở mặt phẳng z, chừa lề đều quanh vật.
 * Trả về tâm x, y và nửa bề ngang, cao tính tới giữa thân vòng.
 */
export function hoopAround(points: readonly THREE.Vector3[], z: number, eye: THREE.Vector3 | null): { x: number; y: number; rx: number; ry: number } {
  const flat = points.map((p): [number, number] => {
    if (!eye) return [p.x, p.y];
    const k = (z - eye.z) / (p.z - eye.z);
    return [eye.x + (p.x - eye.x) * k, eye.y + (p.y - eye.y) * k];
  });
  const xs = flat.map((p) => p[0]);
  const ys = flat.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const x = (x0 + x1) / 2;
  const w = Math.max(1e-3, (x1 - x0) / 2);
  const h = Math.max(1e-3, (y1 - y0) / 2);
  /** Thử vài bề ngang và vài mức hạ tâm, lấy vòng có lề bốn phía đều nhau nhất. */
  let best = { x, y: (y0 + y1) / 2, rx: 0, ry: 0, cost: Infinity };
  for (let i = 0; i <= 12; i++) {
    const y = (y0 + y1) / 2 - (i / 12) * 0.4 * h;
    for (const wide of [1.04, 1.08, 1.12, 1.16, 1.2]) {
      // đã biết bề ngang, tìm bề cao vừa đủ chứa mọi điểm
      const rx = w * wide;
      const ry = Math.max(...flat.map(([px, py]) => Math.abs(py - y) / (1 - Math.min(1, Math.abs(px - x) / rx) ** HOOP_N) ** (1 / HOOP_N)));
      const cost = Math.max(rx - w, y + ry - y1, y0 - y + ry);
      if (cost < best.cost) best = { x, y, rx, ry, cost };
    }
  }
  return { x: best.x, y: best.y, rx: best.rx + HOOP_ROOM * h, ry: best.ry + HOOP_ROOM * h };
}

interface Marker {
  spot: Spot;
  key: string;
  index: number;
  group: THREE.Group;
  ring: THREE.Group;
  hoop: THREE.Mesh | null;
  /** Cỡ lúc nặn vòng, để co giãn theo vật đang trôi. */
  made: { r: number; wide: number };
  touchedAt: number;
  bodyScale: number;
  verdict: { correct: boolean; at: number } | null;
  /** Bé đã thử và chưa đúng: vòng mờ đi, vẫn chạm lại được. */
  spent: boolean;
}

/** Vật liệu của các vòng chọn, dùng chung cho cả bộ cảnh để biên dịch được từ trước. */
function markerMaterials(air: Air) {
  // giữ khối tròn (sáng trên, sẫm dưới) nhưng không bị đêm hay bóng mây làm tối
  const paint = () => airy(craft({ rough: 0.42, grain: 0.05, bump: 0, rim: 0.3 }), air, {
    glows: true,
    extra: { key: "marker", light: "float lit = dot(normal, normalize(vec3(-.35, .75, .55)));\noutgoingLight = diffuseColor.rgb * mix(vec3(.72, .5, .4), vec3(1.24, 1.14, 1.3), smoothstep(-.8, .5, lit)) + vec3(1., .95, .8) * .4 * pow(saturate(lit), 22.);" },
  });
  const ring = paint();
  // vòng đã thử: cùng chất sơn nhưng bạc màu và mờ
  const spent = paint();
  spent.color.set(0xb9a99a);
  spent.opacity = 0.42;
  // nổi trước vật, không bị đất hay tán cây cắt ngang vòng
  for (const m of [ring, spent]) {
    m.depthTest = false;
    m.transparent = true;
  }
  // nền trời xanh sẫm sau làn hơi nước: hơi trắng trên bàn gỗ sáng thì bé không thấy gì
  const lens = new THREE.ShaderMaterial({
    vertexShader: "varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 vQ; void main() {
float r = length(vQ);
vec3 c = mix(vec3(.035, .16, .27), vec3(.09, .33, .45), smoothstep(-.9, .9, vQ.y));
gl_FragColor = vec4(c, .78 * smoothstep(1., .93, r));
#include <colorspace_fragment>
}`,
    transparent: true,
    depthWrite: false,
  });
  return { ring, spent, lens, hit: new THREE.MeshBasicMaterial({ visible: false }) };
}
type MarkerMaterials = ReturnType<typeof markerMaterials>;

/** Vòng gỗ sơn vàng dày như vòng ném đồ chơi, ôm quanh vật bé chọn được. Mặt nước thì không đeo vòng mà tự sáng lên. */
function makeMarker(M: MarkerMaterials, spot: Spot, key: string, index: number, spent: boolean): Marker {
  const group = new THREE.Group();
  const ring = new THREE.Group();
  const wide = spot.wide ?? 1;
  let hoop: THREE.Mesh | null = null;
  if (!spot.pool) {
    // vật bè ngang: vòng hơi vuông vai để ôm gọn
    const soft = 2 / (wide > 1.5 ? HOOP_N : 2);
    const pull = (v: number) => Math.sign(v) * Math.abs(v) ** soft;
    const bend = (a: number) => V(pull(Math.cos(a)) * spot.r * wide, pull(Math.sin(a)) * spot.r, 0);
    const loop = new THREE.CatmullRomCurve3(Array.from({ length: 32 }, (_, i) => bend((i / 16) * Math.PI)), true);
    const mesh = new Parts().add(new THREE.TubeGeometry(loop, 72, Math.min(0.078, spot.r * 0.17), 10, true), 0xffc23c).mesh(spent ? M.spent : M.ring, ring, false, false);
    hoop = mesh;
    if (spot.flat) mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 20;
  }
  if (key === "steam") {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(1, 64), M.lens);
    lens.scale.setScalar(spot.r);
    lens.position.z = -0.4;
    lens.renderOrder = 5.5;
    ring.add(lens);
  }
  const size = spot.pool ? [spot.pool[0], 0.3, spot.pool[1]] as const : ([spot.r * wide * 0.96, spot.r * 0.96, spot.r * 0.96] as const);
  group.add(ring, new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8).scale(...size), M.hit));
  return { spot, key, index, group, ring, hoop, made: { r: spot.r, wide }, touchedAt: -9, bodyScale: spot.body?.scale.x ?? 1, verdict: null, spent };
}

/** Chỗ của các vật trên trời, tính theo khung hình hiện tại. */
interface Sky {
  spots: Record<string, Spot>;
  /** Đưa các vòng khoanh tới chỗ của vật ứng với tâm trạng `m`. */
  locate(m: Mood, bob?: number): void;
  tick(t: number, dt: number, m: Mood, still: boolean, since: number, active: Set<string>, ask: Ask): void;
}

/** Làn hơi nước lúc đang là một đáp án. */
interface Ask {
  /** Độ dồn vào vòng chọn 0..1. */
  show: number;
  /** Vừa chọn đúng 0..1. */
  joy: number;
}

/** Các đỉnh nhô ra xa nhất của khối theo nhiều hướng: đủ để biết hình bóng của nó. */
function outermost(g: THREE.BufferGeometry): THREE.Vector3[] {
  const pos = g.attributes.position!;
  const found = new Set<number>();
  for (const tilt of [-0.5, 0, 0.5])
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      let best = 0;
      let far = -Infinity;
      for (let k = 0; k < pos.count; k++) {
        const d = pos.getX(k) * dx + pos.getY(k) * dy + pos.getZ(k) * tilt;
        if (d > far) {
          far = d;
          best = k;
        }
      }
      found.add(best);
    }
  return [...found].map((k) => V().fromBufferAttribute(pos, k));
}

/** Vòng gỗ đứng trước tâm vật chừng này. */
const RING_AHEAD = 0.25;

function* makeSky(air: Air, place: Place, name: NatureStage["place"], sky: THREE.Group, stand: THREE.Group, hasSun: boolean, hasMoon: boolean, eye: () => THREE.Vector3 | null): Slices<Sky> {
  const cloudY = name === "garden" || name === "pond" ? 4.72 : 4.35;
  if (hasSun) stand.add(makeHoop(air, name === "coast" ? place.shape.level : undefined));
  yield;

  const sun = makeSun(air);
  sky.add(sun.group);
  yield;
  // nặn trăng mất hơn trăm mili giây một mạch: chuyện không có đêm thì khỏi
  const moon = hasMoon ? makeMoon(air) : null;
  if (moon) sky.add(moon.group);
  yield;
  const stars = makeStars(air, starSpots(26));
  const cloud = makeCloud(air);
  sky.add(stars.mesh, cloud.group);
  yield;
  const bow = makeRainbow(air, name === "meadow" ? 2.9 : 2.25, name === "meadow" ? 0.15 : 0.125);
  bow.group.position.set(name === "meadow" ? 0.2 : 0.35, name === "coast" ? 1.15 : name === "meadow" ? 0.95 : 1.85, name === "coast" ? -0.6 : -1.15);
  const beam = makeBeam();
  sky.add(bow.group, beam.mesh);
  yield;

  const rain = makeRain(air, place.surface, (x, z) => place.shape.level !== undefined && place.land.height(x, z) < place.shape.level);
  const snow = makeSnow(air, place.surface);
  const wind = makeWind(air);
  const bolt = makeBolt(air);
  const prism = makePrism(air);
  const drop = V(-0.35, name === "coast" ? 3.0 : 3.05, 0.9);
  prism.group.position.copy(drop);
  sky.add(rain.group, snow.group, wind.group, bolt.mesh, prism.group);
  const vapor = place.vapor ? makeVapor(air) : null;
  if (vapor) sky.add(vapor.group);
  yield;

  const world = V();
  const spots: Record<string, Spot> = {
    sun: { at: V(), r: 0.9, body: sun.spin },
    moon: { at: V(), r: 0.62, body: moon?.spin },
    cloud: { at: V(), r: 0.9, wide: 2.1, body: cloud.mesh },
    rain: { at: V(), r: 0.62 },
    snow: { at: V(), r: 0.6 },
    steam: { at: V(), r: 0.72 },
    rainbow: { at: V(bow.group.position.x, bow.group.position.y + (name === "meadow" ? 2.45 : 1.85), bow.group.position.z), r: 0.62, wide: 1.9 },
    prism: { at: drop, r: 0.6 },
  };

  const aim = place.vapor?.from ?? (place.plant ? place.plant.at.plant : V(-0.4, place.surface(-0.4, 0.6), 0.6));
  // đồng cỏ không có gì để nắng rọi vào riêng: chỉ cần cả cảnh sáng lên
  const beaming = !!place.vapor || !!place.plant;
  const cloudAt = (m: Mood) => V(m.cloudX + 0.35 * m.wind, cloudY - 0.26 * m.dark, -0.1);
  const around = outermost(cloud.mesh.geometry);
  const moved = around.map(() => V());
  function locate(m: Mood, bob = 0) {
    const size = m.cloud * 1.08;
    const at = cloudAt(m);
    const base = at.y + cloud.bottom * size;
    spots.sun!.at.copy(onHoop(m.sunDeg, HOOP.z + 0.12));
    spots.moon!.at.copy(onHoop(m.moonDeg, HOOP.z + 0.12));
    // vòng ôm đúng hình đám mây như máy quay đang thấy: mây to nhỏ, trôi đi đâu vòng theo đó
    const wide = size * (1 + 0.04 * m.dark);
    const tall = size * (1 + 0.06 * m.dark);
    around.forEach((p, i) => moved[i]!.set(at.x + p.x * wide, at.y + bob + p.y * tall, at.z + p.z * size));
    const fit = hoopAround(moved, at.z, eye());
    spots.cloud!.at.set(fit.x, fit.y, at.z - RING_AHEAD);
    spots.cloud!.r = fit.ry;
    spots.cloud!.wide = fit.rx / fit.ry;
    spots.rain!.at.set(at.x, mix(base, place.surface(at.x, 0), 0.48), 0.3);
    spots.snow!.at.copy(spots.rain!.at);
    if (place.vapor) spots.steam!.at.copy(place.vapor.from).add(V(0.28, 1.2, 0));
  }
  return {
    spots,
    locate,
    tick(t, dt, m, still, since, active, ask) {
      const up = (deg: number) => ss(-4, 12, deg) * ss(184, 168, deg);
      const sunUp = m.sun * up(m.sunDeg);
      sun.group.position.copy(onHoop(m.sunDeg, HOOP.z + 0.12));
      sun.group.scale.setScalar(Math.max(0.001, sunUp * (1 + 0.1 * m.shine + 0.16 * m.warm)));
      sun.group.visible = sunUp > 0.01;
      if (!still) sun.spin.rotation.z -= dt * (0.05 + 0.22 * (active.has("sun") ? 1 : 0));
      sun.heat.value = mix(0.25, 1, m.shine);
      sun.glow.material.uniforms.uPower!.value = mix(0.16, 0.6, m.shine);
      const moonUp = m.moon * up(m.moonDeg);
      const moonAt = onHoop(m.moonDeg, HOOP.z + 0.12);
      if (moon) {
        moon.group.position.copy(moonAt);
        moon.group.scale.setScalar(Math.max(0.001, moonUp * 1.2));
        moon.group.visible = moonUp > 0.01;
      }
      stars.update(m.night, still ? 0 : t);

      const heave = still ? 0 : 0.035 * Math.sin(t * 0.8);
      const size = m.cloud * 1.08;
      cloud.group.position.copy(cloudAt(m)).y += heave;
      cloud.group.scale.set(Math.max(0.001, size * (1 + 0.04 * m.dark)), Math.max(0.001, size * (1 + 0.06 * m.dark)), Math.max(0.001, size));
      cloud.group.visible = m.cloud > 0.01;
      cloud.dark.value = m.dark;
      const base = cloud.group.position.y + cloud.bottom * size;

      rain.update(m.rain, still ? 3.1 : t, cloud.group.position.x, base + 0.06, -0.05, size);
      snow.update(m.snow, still ? 3.1 : t, cloud.group.position.x, base + 0.06, 0);
      wind.update(m.wind, still ? 1.6 : t);
      air.uFlash.value = still ? 0 : bolt.update(m.bolt, t, cloud.group.position.x + 0.25, base - 0.02, 0.45);
      if (still) bolt.update(m.bolt, 0.9, cloud.group.position.x + 0.25, base - 0.02, 0.45);
      prism.update(m.prism, t, still ? 9 : since - 0.8);
      bow.set(m.bow);
      const warmup = clamp((since - 0.3) / 1.2);
      beam.set((beaming && (active.has("sun") || active.has("steam")) ? warmup : 0) * m.shine * (1 - m.night) * (1 - m.warm) * sunUp, sun.group.position, aim, place.plant ? 0.9 : 1.35);
      if (vapor && place.vapor) vapor.update(m.vapor, still ? 4.2 : t, place.vapor.from, place.vapor.spread, V(m.cloudX, cloudY - 0.25, -0.1), { at: spots.steam!.at, r: spots.steam!.r, ...ask });

      air.uSunAt.value.copy(sky.localToWorld(world.copy(sun.group.position).multiplyScalar(4).add(V(0, 4, 9))));
      air.uMoonAt.value.copy(sky.localToWorld(world.copy(moonAt).multiplyScalar(4).add(V(0, 4, 9))));
      air.uSunGlow.value = sunUp * m.shine * (1 - 0.6 * m.dark);

      locate(m, heave);
    },
  };
}

/** Câu chuyện kể gần nhất. Xoay máy thì lõi dựng lại cảnh: phải đứng đúng nhịp cũ chứ không kể lại từ đầu. */
let told = { id: -1, step: 1 };

/**
 * Trả về ngay với cái khay còn trống; mọi thứ khác nặn dần trong `tick` nên cú chạm của bé luôn được đáp lại tức thì.
 * Nặn xong mới kể: các nhịp Annie đã nói qua trong lúc chờ được diễn bù nhanh, đúng thứ tự.
 */
export function createNature(shot: StageShot, ctx: DeskSetContext): DeskSet {
  const script = shot.script as NatureScript;
  const { place: name, beats } = script;
  const layout = LAYOUTS[ctx.layout];
  const group = new THREE.Group();
  const air = createAir();

  // --------------------------------------------------- dựng cảnh
  const scenes = beats.map((_, i) => moodAt(name, beats, i + 1));
  const moods = scenes.map((s) => s.mood);
  // câu đố có thể hỏi mặt trăng dù chuyện không có đêm
  const hasMoon = moods.some((m) => m.moon > 0) || !!script.quiz?.choices.some((c) => c.target === "moon");
  const hasSun = moods.some((m) => m.sun > 0 || m.moon > 0);
  const hasSky = hasSun || moods.some((m) => m.cloud > 0 || m.bow > 0 || m.wind > 0);
  const { a, b, n }: Pick<LandShape, "a" | "b" | "n"> = name === "space" ? SPACE : SHAPES[name];
  /** solid: đồ trên khay, xong món nào mọc lên món đó. sky: trời và mưa gió, chỉ hiện khi câu chuyện bắt đầu. */
  const solid = new THREE.Group();
  const above = new THREE.Group();
  above.visible = false;
  for (const g of [solid, above]) g.position.copy(layout.center);
  const night = makeNight(layout.center);
  night.mesh.visible = false;
  const markerRoot = new THREE.Group();
  markerRoot.position.copy(layout.center);
  group.add(solid, above, night.mesh, markerRoot);

  let place: Place | null = null;
  let space: Space | null = null;
  let sky: Sky | null = null;
  let spots: Record<string, Spot> = {};
  let row: QuizRow | null = null;
  let quizMaterials: StageMaterials | null = null;
  let leaf: THREE.Group | null = null;
  let ringMaterials: MarkerMaterials | null = null;
  let sparkles: ReturnType<typeof makeSparkles> | null = null;
  const reel = new Reel(() => ctx.still);
  const askedByProps = script.quiz?.mode === "props" && script.quiz.choices.length > 1;
  const askedInScene = script.quiz?.mode === "scene";
  /** Toạ độ trong khay → toạ độ thế giới. */
  const toWorld = (p: THREE.Vector3) => p.clone().add(layout.center);

  /** Mắt máy quay trong toạ độ của khay. */
  const eyeAt = V();
  const eye = () => (shop.camera ? eyeAt.copy(shop.camera.position).sub(layout.center) : null);
  const shop = new Workshop(group, [{ group: solid, rise: true }, { group: above, rise: false }]);
  function* buildWorld(): Slices<void> {
    const base = new THREE.Group();
    const wood = trayMaterial(air);
    yield;
    base.add(makeTray(a, b, n, wood));
    contact(base, [[0.12, 0.12, a + 1.15, b + 1.0, 0.72], [0, b + 0.1, a * 0.9, 0.4, 0.4]]);
    solid.add(base);
    yield;
    if (name === "space") {
      space = yield* makeSpace(air, solid);
      const stars = makeStars(air, starSpots(24));
      stars.update(1, 0);
      above.add(stars.mesh);
    } else {
      place = yield* LANDS[name](air, solid);
      sky = yield* makeSky(air, place, name, above, solid, hasSun, hasMoon, eye);
      const actor = scenes[step - 1]?.actor;
      if (actor && place.performer) shop.ahead(yield* place.performer.prepare(actor));
    }
    shop.ahead(night.mesh);
    spots = { ...place?.spots, ...sky?.spots, ...space?.spots };
    if (place?.performer) spots.actor = { at: place.performer.at, r: 0.8 };
  }
  /** Những thứ các nhịp sau mới cần: nặn tiếp trong lúc nhịp đầu đang diễn. */
  function* buildLater(): Slices<void> {
    for (const s of scenes) {
      if (!s.actor || !place?.performer) continue;
      shop.ahead(yield* place.performer.prepare(s.actor));
      yield;
    }
    if (ctx.layout === "wide" && scenes.some((s) => s.umbrella)) {
      leaf = lotusUmbrella();
      shop.ahead(leaf);
      yield;
    }
    if (askedByProps) {
      for (const c of script.quiz!.choices) {
        if (c.prop) propParts(c.prop);
        yield;
      }
      quizMaterials = stageMaterials();
      row = new QuizRow(script.quiz!, quizMaterials, reel, ctx.layout, layout.center.x, layout.center.z + b + layout.quizGap);
      group.add(row.group);
      shop.ahead(row.group);
    }
    if (askedInScene) {
      ringMaterials = markerMaterials(air);
      sparkles = makeSparkles(air);
      markerRoot.add(sparkles.mesh);
      const sample = new THREE.Group();
      const speck = new Parts().add(new THREE.SphereGeometry(0.01, 3, 2), 0xffffff).geometry();
      sample.add(new THREE.Mesh(speck, ringMaterials.ring), new THREE.Mesh(speck, ringMaterials.spent), new THREE.Mesh(speck, ringMaterials.lens), sparkles.mesh.clone());
      shop.ahead(sample);
    }
  }

  // --------------------------------------------------- trạng thái
  let current = shot;
  const resumed = told.id === shot.id;
  let auto = 1;
  const wanted = () => clamp(current.beat ?? auto, 1, beats.length);
  let step = clamp(resumed ? (shot.beat ?? told.step) : 1, 1, beats.length);
  auto = step;
  let ready = false;
  let since = 0;
  /** Lúc bắt đầu nhịp theo đồng hồ thật: máy chậm thì `since` trôi chậm hơn lời Annie. */
  let playedAt = 0;
  let scene: Scene = moodAt(name, beats, 0);
  let active = new Set<string>();
  let pointing = false;
  let glance = 0;
  let holding = false;
  let quizAt = -1;
  let solved = false;
  let solvedAt = -9;
  /** Đã thử bày vòng chọn cho lần đố này (kể cả khi không có vật nào hợp). */
  let tried = false;
  let clock = 0;
  let hush = 0;
  let asking = 0;
  /** Các đáp án bé đã thử mà chưa đúng. */
  const spent = new Set<number>();
  /**
   * Chọn sai: cả cảnh diễn lại, vòng chọn cất đi cho bé xem. Vòng (và nút HTML của các đáp án qua `onHotspots`)
   * chỉ trở lại khi diễn xong: đó là lúc ứng dụng hỏi lại câu đố.
   */
  let replay: { at: number; begun: boolean; moved: boolean; step: number; stepAt: number } | null = null;
  const watching = () => replay?.begun ?? false;
  const asks = () => markers.length > 0 && !watching();
  /** Vòng đang cất đi 0..1; `settling`: đang hiện ra, hiện đủ thì báo lại vùng chạm. */
  let tucked = 0;
  let settling = false;

  // mưa ngay nhịp đầu ("trời vừa mưa"): mây đã sẫm sẵn, khỏi chờ
  const wetStart = scenes[0]!.mood.rain > 0 ? { cloud: 0.5, dark: 0.6 } : {};
  const start = step > 1 ? moodAt(name, beats, step - 1).mood : { ...scene.mood, sun: 0, sunDeg: 172, shine: 0, plant: name === "garden" ? -1 : 0, ...wetStart };
  const eases = Object.fromEntries(
    (Object.keys(start) as MoodKey[]).map((k) => [k, new Ease(start[k], k === "plant" ? PLANT_SPEED : (RATE[k] ?? 2.2), k === "plant")]),
  ) as Record<MoodKey, Ease>;
  const mood = { ...start } as Mood;

  const staging: DeskStaging = {
    annie: layout.annie,
    frame: new THREE.Box3(V(-a - 0.3, 0, -b * 0.7), V(a + 0.3, name === "space" ? 3.7 : hasSky ? 5.55 : name === "pond" ? 3.9 : 4.3, b + 0.3)).translate(layout.center),
    pitch: name === "space" ? layout.pitch + 0.08 : layout.pitch,
  };

  function play(n: number) {
    step = n;
    told = { id: shot.id, step: n };
    since = 0;
    playedAt = performance.now();
    glance = 0;
    scene = moodAt(name, beats, n);
    active = new Set([scene.focus]);
    for (const k of Object.keys(eases) as MoodKey[]) {
      const e = eases[k];
      const goal = scene.mood[k];
      if (goal === e.goal) continue;
      e.goal = goal;
      if (k === "plant") e.rate = Math.max(PLANT_SPEED, Math.abs(goal - e.x) / 3);
      // tắt đi thì tắt ngay, chỉ thứ mới hiện mới phải chờ tới lượt
      e.wait = goal > e.x || k === "moonDeg" ? (scene.after[k] ?? 0) : 0;
    }
    place?.performer?.show(scene.actor);
    pointing = false;
  }

  const bears = beats.some((x) => x.fx?.some((k) => k === "bloom" || k === "fruit"));

  // --------------------------------------------------- câu đố trong cảnh
  let markers: Marker[] = [];

  function openQuiz(open: boolean) {
    if (open && row && !row.isOpen) {
      staging.frame = framing(staging.frame, row.box);
      staging.annie = { ...layout.annie, at: layout.annie.at.clone().add(V(0, 0, layout.quizStep)) };
      staging.pitch = layout.quizPitch;
      row.show(() => ctx.invalidate());
      ctx.invalidate();
    }
    const quiz = script.quiz;
    if (!open) {
      tried = false;
      replay = null;
    }
    const want = open && quiz?.mode === "scene";
    if (want === markers.length > 0 || !ringMaterials || (want && tried)) return;
    tried = want;
    const M = ringMaterials;
    if (!want) {
      for (const m of markers) dropMarker(m);
      markers = [];
      quizAt = -1;
    } else {
      makeWay();
      // chọn theo chỗ các vật SẼ đứng, để mở câu đố lúc nào cũng ra cùng một bộ vòng
      sky?.locate(Object.fromEntries((Object.keys(eases) as MoodKey[]).map((k) => [k, eases[k].goal])) as Record<MoodKey, number>);
      const lean = Math.sin(staging.pitch ?? 0.3);
      const found = quiz!.choices.flatMap((c, index) => {
        const spot = c.target ? spots[c.target] : undefined;
        if (!spot) return [];
        const { x, y, z } = spot.at;
        return [{ key: c.target!, spot, index, correct: c.correct, at: [x, y - z * lean] as [number, number], r: [spot.r * (spot.wide ?? 1), spot.r * (spot.flat ? lean : 1)] as [number, number] }];
      });
      markers = clearest(found).map((c) => makeMarker(M, c.spot, c.key, c.index, spent.has(c.index)));
      calm(markers.map((m) => m.key));
      markers.forEach((m) => {
        markerRoot.add(m.group);
      });
      quizAt = since;
      tucked = ctx.still ? 0 : 1;
      settling = true;
      placeMarkers(clock, 0);
    }
  }

  /** Mưa là một đáp án trong vườn: cho rơi cạnh cây, để vòng mưa không đè lên lá. */
  function makeWay() {
    if (place?.plant && script.quiz!.choices.some((c) => c.target === "rain")) eases.cloudX.goal = 2.15;
  }

  /** Theo dõi lần diễn lại sau khi bé chọn sai; diễn xong nhịp cuối thì bày vòng ra hỏi tiếp. */
  function followReplay(t: number) {
    if (!replay) return;
    if (!replay.begun && t - replay.at > SHAKE_S) {
      replay.begun = true;
      ctx.invalidate();
    }
    if (step !== replay.step) {
      replay.step = step;
      replay.stepAt = t;
      replay.moved = true;
    }
    const atEnd = step === wanted() && step === beats.length && since > askAfter(scene);
    // ứng dụng không cho diễn lại nhịp nào, hoặc bỏ dở giữa chừng: đừng bắt bé chờ mãi
    const over = replay.moved ? atEnd || t - replay.stepAt > REPLAY_LOST_S : t - replay.at > REPLAY_WAIT_S;
    if (!over || !replay.begun) return;
    replay = null;
    for (const m of markers) {
      if (!m.verdict) continue;
      m.verdict = null;
      m.spent = true;
      if (m.hoop && ringMaterials) m.hoop.material = ringMaterials.spent;
    }
    makeWay();
    calm(markers.map((m) => m.key));
    settling = true;
  }

  /** Vật liệu của vòng dùng chung cho lần đố sau: chỉ bỏ hình. */
  function dropMarker(m: Marker) {
    m.group.removeFromParent();
    m.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }

  /** Lúc đố: vật làm phương án phải thấy rõ dù nhịp cuối đã cho nó lùi về nền; gió chớp không ai hỏi tới thì ngớt. */
  function calm(asked: string[]) {
    const keep = new Set(asked.map((k) => SHOWN[k]));
    for (const k of keep) if (k) eases[k].goal = Math.max(eases[k].goal, k === "vapor" ? 1 : 0.6);
    for (const k of ["wind", "bolt"] as const) if (!keep.has(k)) eases[k].goal = 0;
    if (keep.has("rain")) return;
    // chuyện kết ở cơn mưa thì mưa vẫn rơi nhẹ dưới mây xám: đó là thứ bé nhìn để nghĩ
    const raining = scene.mood.rain > 0;
    eases.rain.goal = raining ? Math.min(scene.mood.rain, QUIZ_RAIN) : 0;
    eases.dark.goal = Math.min(eases.dark.goal, raining ? 0.8 : 0.4);
  }

  function placeMarkers(t: number, dt: number) {
    const fade = (x: number, goal: number) => (ctx.still ? goal : x + (goal - x) * (1 - Math.exp(-dt * 4)));
    tucked = ctx.still ? +watching() : tucked + (+watching() - tucked) * (1 - Math.exp(-dt * 9));
    const out = ss(0.98, 0.1, tucked);
    // vòng của đáp án: nở bung một cái rồi tan, trả lại cảnh sáng như thường (giảm chuyển động thì giữ vòng làm dấu)
    const freed = solved && !ctx.still ? ss(0.35, 0.8, t - solvedAt) : 0;
    hush = fade(hush, asks() ? (solved ? 0 : 1) : 0);
    air.uHush.value = hush;
    const joy = solved ? Math.exp(-(t - solvedAt) * 0.9) : 0;
    let steam = 0;
    let pool = 0;
    markers.forEach((m, i) => {
      m.group.position.copy(m.spot.at);
      m.group.position.z += m.spot.pool ? 0 : RING_AHEAD;
      // từng vật được mời một: nhún lên, sáng hơn hai vật kia
      const turn = (t * 0.7) % markers.length;
      const call = ctx.still || solved ? 0 : Math.max(0, Math.sin(clamp(turn - i) * Math.PI));
      const press = Math.max(0, 1 - (t - m.touchedAt) / 0.5);
      let size = out * (1 + 0.12 * call * (m.spent ? 0.3 : 1) - 0.12 * press * Math.cos((1 - press) * 12));
      let shake = 0;
      let lit = Math.max(call, press);
      const v = m.verdict;
      const right = v?.correct ?? false;
      if (solved && !right) {
        // đã đúng: hai vòng kia rút đi, chỉ còn đáp án
        size *= ss(0.45, 0, t - solvedAt);
        lit = 0;
      }
      if (v) {
        const u = t - v.at;
        if (right) {
          size *= 1 + 0.2 * Math.exp(-u * 2) * Math.abs(Math.sin(u * 7));
          lit = Math.max(0.35, joy);
          if (m.spot.body) m.spot.body.scale.setScalar(m.bodyScale * (1 + 0.2 * Math.exp(-u * 1.8) * Math.abs(Math.sin(u * 6))));
        } else shake = 0.09 * Math.exp(-u * 4.5) * Math.sin(u * 30);
      }
      const shown = solved && !right ? size : out * (1 - freed);
      if (right) m.ring.scale.setScalar(Math.max(0.001, (1 + 0.5 * ss(0, 0.45, t - solvedAt)) * (1 - freed)));
      if (m.key === "steam") steam = shown;
      m.group.position.x += shake;
      // vật đang trôi hay to nhỏ thì vòng co giãn theo
      const tall = m.spot.r / m.made.r;
      const wide = (tall * (m.spot.wide ?? 1)) / m.made.wide;
      m.group.scale.set(size * wide, size * tall, size).clampScalar(0.001, 9);
      m.group.visible = size > 0.02;
      air.uAsk.value[i]!.set(...toWorld(m.spot.at).toArray(), m.spot.r * Math.max(1, (m.spot.wide ?? 1) * 0.9));
      air.uLit.value.setComponent(i, lit);
      const water = place?.water;
      if (m.spot.pool && water) {
        pool = shown * (m.spent ? 0.4 : 1);
        const [rx, rz] = m.spot.pool;
        const swell = 1 + 0.05 * call + (right ? 0.12 * joy : 0);
        water.pool.value.set(m.spot.at.x + shake, m.spot.at.z, rx * swell, rz * swell);
        water.call.value.y = lit;
      }
    });
    if (settling && !watching() && tucked < 0.03) {
      settling = false;
      ctx.invalidate();
    }
    // vòng thu lại thì sợi hơi trong đó tan cùng lúc
    asking = Math.min(steam, fade(asking, steam));
    const water = place?.water;
    if (water) water.call.value.x = fade(water.call.value.x, pool);
    const winner = solved ? markers.find((m) => m.verdict?.correct) : undefined;
    if (winner) sparkles?.update(ctx.still ? 9 : t - solvedAt, winner.spot.at, winner.spot.pool ? 0.7 : winner.spot.r, winner.spot.wide);
    return joy;
  }

  const TOYS: Record<string, string> = { boat: "Con thuyền", house: "Ngôi nhà", flower: "Bông hoa", cloud: "Đám mây" };
  /** Đồ chạm cho vui: không gửi gì, nhưng luôn nhún lại với bé. Mây còn chưa hiện thì chưa chạm được. */
  const toys = (): DeskTouchable[] =>
    Object.entries(TOYS).flatMap(([k, label]) => {
      const body = spots[k]?.body;
      if (!body || markers.some((m) => m.key === k) || (k === "cloud" && eases.cloud.goal < 0.5)) return [];
      return [{ id: `toy-${k}`, label, object: body, tap: null }];
    });

  /** Khay đã đủ đồ: bắt đầu kể, và nặn tiếp phần sau. */
  function begin() {
    ready = true;
    above.visible = true;
    play(step);
    // vừa xoay máy: bé đã xem nhịp này rồi, không bắt chờ thêm
    if (resumed) since = askAfter(scene);
    shop.start(buildLater(), () => undefined);
    ctx.invalidate();
  }
  shop.start(buildWorld(), begin);

  const set: DeskSet = {
    group,
    staging,
    touchables(): DeskTouchable[] {
      if (row?.isOpen) return row.touchables();
      if (!ready) return [];
      return [
        ...(watching() ? [] : markers)
          .filter((m) => !solved || m.verdict?.correct)
          .map((m) => ({
            id: `target-${m.key}`,
            label: script.quiz!.choices[m.index]!.label || DIORAMA_TARGETS[m.key]!.label,
            object: m.group,
            // đã đúng rồi: vẫn nhún khi chạm nhưng không gửi thêm kết quả
            tap: solved ? null : ({ on: "choice", choice: script.quiz!.choices[m.index]!, index: m.index } as const),
            onTouch: () => void (m.touchedAt = clock),
          })),
        ...toys(),
      ];
    },
    update(next) {
      if (next.type !== "stage" || next.id !== current.id || next.script?.stage !== "nature" || next.script.place !== name || next.script.beats.length !== beats.length) return false;
      const was = current.beat;
      current = next;
      if (next.beat === null && was !== null) auto = step;
      // Annie quay lại nhịp trước thì theo ngay; đi tới thì `tick` diễn lần lượt, không nhảy cóc
      if (ready && wanted() < step) play(wanted());
      if (!next.quizOpen) openQuiz(false);
      return true;
    },
    answer(index, correct) {
      const m = markers.find((x) => x.index === index);
      const first = m ? correct && !solved : (row?.answer(index, correct) ?? false);
      if (m && !solved) {
        m.verdict = { correct, at: clock };
        if (correct) replay = null;
        else {
          spent.add(index);
          replay = { at: clock, begun: false, moved: false, step, stepAt: clock };
        }
      }
      if (!first) return null;
      solved = true;
      solvedAt = clock;
      ctx.annie.play("cheer", false, () => undefined);
      ctx.invalidate();
      return m ? toWorld(m.spot.at) : row!.spot(index);
    },
    tick(t, dt) {
      const still = ctx.still;
      clock = t;
      shop.tick(dt, still);
      air.uNight.value = name === "space" ? 0.55 : mood.night;
      if (!ready) {
        // khay đang mọc lên: Annie háo hức nhìn về phía đó
        if (!pointing) ctx.annie.lookAt(toWorld(V(0, 1.4, 0)));
        pointing = true;
        return;
      }
      since += dt;
      if (current.beat === null && step === auto && step < beats.length && (current.quizOpen || since > BEAT_S)) auto = step + 1;
      const late = wanted() - step;
      if (late > 0 && (still || Math.max(since, (performance.now() - playedAt) / 1000) > CATCH_UP_S)) play(still ? wanted() : step + 1);
      if (current.quizOpen && step === wanted() && (still || since > askAfter(scene))) openQuiz(true);
      // còn nợ nhịp thì diễn nhanh gấp đôi cho kịp lời
      const pace = late > 1 || (late > 0 && current.quizOpen) ? 2 : 1;
      for (const k of Object.keys(eases) as MoodKey[]) {
        eases[k].step(dt * pace, still);
        mood[k] = eases[k].x;
      }
      followReplay(t);
      if (asks()) mood.orbit = mood.lunar = 0;

      air.uTime.value = still ? 0 : t;
      air.uWarm.value = mood.warm;
      air.uSnow.value = mood.cover;
      air.uWet.value = clamp(mood.rain);
      air.uWind.value = still ? 0 : mood.wind;
      night.set(mood.night, ss(0.25, 1, mood.warm));

      const joy = placeMarkers(t, dt);
      sky?.tick(t, dt, mood, still, since, active, { show: asking, joy });
      if (space) {
        space.update(t, dt, mood, still, asks());
      }
      if (place) {
        place.update(still ? 0 : t, dt, mood);
        place.plant?.update(mood.plant, still ? 0 : t, still ? 0 : mood.wind, bears);
        place.performer?.update(t, dt, still);
        if (place.water) {
          place.water.spark.value = air.uSunGlow.value;
          place.water.stir.value = 0.35 + 0.5 * mood.wind + 0.3 * clamp(mood.rain);
        }
      }
      reel.tick(dt);
      row?.tick(dt, still);
      if (quizAt >= 0 && since - quizAt > 1.6) {
        // vật đã về chỗ: cập nhật lại vùng chạm một lần
        quizAt = -1;
        ctx.invalidate();
      }
      guideAnnie();
    },
    dispose() {
      shop.dispose();
      reel.clear();
      row?.dispose();
      markers.forEach(dropMarker);
      for (const m of [...Object.values(quizMaterials ?? {}), ...Object.values(ringMaterials ?? {})]) m.dispose();
      place?.performer?.dispose();
      if (leaf) disposeTree(leaf);
      disposeTree(group);
    },
  };

  /** Annie nhìn theo thứ đang diễn, chỉ tay lúc đầu nhịp, giương lá sen khi mưa tới. */
  function guideAnnie() {
    // máy dọc: Annie đứng trước khay, tán lá sẽ che mất hạt giống và con thuyền
    const rainy = ctx.layout === "wide" && scene.umbrella && mood.rain > 0.12;
    if (rainy !== holding) {
      holding = rainy;
      leaf ??= lotusUmbrella();
      ctx.annie.hold(rainy ? leaf : null);
    }
    const spot = spots[scene.focus] ?? spots.sun ?? spots.tree;
    if (!spot || since < glance) return;
    glance = since + 0.12;
    const quizzing = asks() || !!row?.isOpen;
    const at = toWorld(spot.at);
    ctx.annie.lookAt(quizzing || since > BEAT_S * 0.85 ? null : at);
    const point = !quizzing && !rainy && since > 0.25 && since < POINT_S;
    if (point) ctx.annie.pointAt(at);
    else if (pointing) ctx.annie.pointAt(null);
    pointing = point;
  }

  return set;
}
