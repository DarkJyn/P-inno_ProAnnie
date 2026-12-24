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

/** Nửa bề cao vòng ôm đám mây cỡ 1. */
const CLOUD_R = 0.86;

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

interface Marker {
  spot: Spot;
  key: string;
  index: number;
  group: THREE.Group;
  ring: THREE.Group;
  touchedAt: number;
  bodyScale: number;
  verdict: { correct: boolean; at: number } | null;
}

/** Vật liệu của các vòng chọn, dùng chung cho cả bộ cảnh để biên dịch được từ trước. */
function markerMaterials(air: Air) {
  // giữ khối tròn (sáng trên, sẫm dưới) nhưng không bị đêm hay bóng mây làm tối
  const ring = airy(craft({ rough: 0.42, grain: 0.05, bump: 0, rim: 0.3 }), air, {
    glows: true,
    extra: { key: "marker", light: "float lit = dot(normal, normalize(vec3(-.35, .75, .55)));\noutgoingLight = diffuseColor.rgb * mix(vec3(.72, .5, .4), vec3(1.24, 1.14, 1.3), smoothstep(-.8, .5, lit)) + vec3(1., .95, .8) * .4 * pow(saturate(lit), 22.);" },
  });
  // nổi trước vật, không bị đất hay tán cây cắt ngang vòng
  ring.depthTest = false;
  ring.transparent = true;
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
  return { ring, lens, hit: new THREE.MeshBasicMaterial({ visible: false }) };
}
type MarkerMaterials = ReturnType<typeof markerMaterials>;

/** Vòng gỗ sơn vàng dày như vòng ném đồ chơi, ôm quanh vật bé chọn được. Mặt nước thì không đeo vòng mà tự sáng lên. */
function makeMarker(M: MarkerMaterials, spot: Spot, key: string, index: number): Marker {
  const group = new THREE.Group();
  const ring = new THREE.Group();
  const wide = spot.wide ?? 1;
  if (!spot.pool) {
    const loop = new THREE.CatmullRomCurve3(Array.from({ length: 32 }, (_, i) => V(Math.cos((i / 16) * Math.PI) * spot.r * wide, Math.sin((i / 16) * Math.PI) * spot.r, 0)), true);
    const mesh = new Parts().add(new THREE.TubeGeometry(loop, 72, Math.min(0.078, spot.r * 0.17), 10, true), 0xffc23c).mesh(M.ring, ring, false, false);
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
  return { spot, key, index, group, ring, touchedAt: -9, bodyScale: spot.body?.scale.x ?? 1, verdict: null };
}

/** Chỗ của các vật trên trời, tính theo khung hình hiện tại. */
interface Sky {
  spots: Record<string, Spot>;
  /** Đưa các vòng khoanh tới chỗ của vật ứng với tâm trạng `m`. */
  locate(m: Mood): void;
  tick(t: number, dt: number, m: Mood, still: boolean, since: number, active: Set<string>, ask: Ask): void;
}

/** Làn hơi nước lúc đang là một đáp án. */
interface Ask {
  /** Độ dồn vào vòng chọn 0..1. */
  show: number;
  /** Vừa chọn đúng 0..1. */
  joy: number;
}

function* makeSky(air: Air, place: Place, name: NatureStage["place"], sky: THREE.Group, stand: THREE.Group, hasSun: boolean): Slices<Sky> {
  const cloudY = name === "garden" || name === "pond" ? 4.72 : 4.35;
  if (hasSun) stand.add(makeHoop(air));
  yield;

  const sun = makeSun(air);
  sky.add(sun.group);
  yield;
  const moon = makeMoon(air);
  sky.add(moon.group);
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
    moon: { at: V(), r: 0.62, body: moon.spin },
    cloud: { at: V(), r: CLOUD_R, wide: 2.1, body: cloud.mesh },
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
  function locate(m: Mood) {
    const size = m.cloud * 1.08;
    const at = cloudAt(m);
    const base = at.y + cloud.bottom * size;
    spots.sun!.at.copy(onHoop(m.sunDeg, HOOP.z + 0.12));
    spots.moon!.at.copy(onHoop(m.moonDeg, HOOP.z + 0.12));
    spots.cloud!.at.copy(at).add(V(0, 0.26 * size, 0.5));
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
      moon.group.position.copy(onHoop(m.moonDeg, HOOP.z + 0.12));
      moon.group.scale.setScalar(Math.max(0.001, moonUp * 1.2));
      moon.group.visible = moonUp > 0.01;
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
      air.uMoonAt.value.copy(sky.localToWorld(world.copy(moon.group.position).multiplyScalar(4).add(V(0, 4, 9))));
      air.uSunGlow.value = sunUp * m.shine * (1 - 0.6 * m.dark);

      locate(m);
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

  const shop = new Workshop(group, [{ group: solid, rise: true }, { group: above, rise: false }]);
  function* buildWorld(): Slices<void> {
    const base = new THREE.Group();
    base.add(makeTray(a, b, n, trayMaterial(air)));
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
      sky = yield* makeSky(air, place, name, above, solid, hasSun);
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
      sample.add(new THREE.Mesh(speck, ringMaterials.ring), new THREE.Mesh(speck, ringMaterials.lens), sparkles.mesh.clone());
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
    dim: 0,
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
    const dim = 0.24 * scene.mood.night;
    if (dim !== staging.dim) {
      staging.dim = dim;
      ctx.invalidate();
    }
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
    if (!open) tried = false;
    const want = open && quiz?.mode === "scene";
    if (want === markers.length > 0 || !ringMaterials || (want && tried)) return;
    tried = want;
    const M = ringMaterials;
    if (!want) {
      for (const m of markers) dropMarker(m);
      markers = [];
      quizAt = -1;
    } else {
      // mưa là một đáp án trong vườn: cho rơi cạnh cây, để vòng mưa không đè lên lá
      if (place?.plant && quiz!.choices.some((c) => c.target === "rain")) eases.cloudX.goal = 2.15;
      if (spots.cloud) spots.cloud.r = CLOUD_R * eases.cloud.goal * 1.08;
      // chọn theo chỗ các vật SẼ đứng, để mở câu đố lúc nào cũng ra cùng một bộ vòng
      sky?.locate(Object.fromEntries((Object.keys(eases) as MoodKey[]).map((k) => [k, eases[k].goal])) as Record<MoodKey, number>);
      const lean = Math.sin(staging.pitch ?? 0.3);
      const found = quiz!.choices.flatMap((c, index) => {
        const spot = c.target ? spots[c.target] : undefined;
        if (!spot) return [];
        const { x, y, z } = spot.at;
        return [{ key: c.target!, spot, index, correct: c.correct, at: [x, y - z * lean] as [number, number], r: [spot.r * (spot.wide ?? 1), spot.r * (spot.flat ? lean : 1)] as [number, number] }];
      });
      markers = clearest(found).map((c) => makeMarker(M, c.spot, c.key, c.index));
      calm(markers.map((m) => m.key));
      markers.forEach((m) => {
        markerRoot.add(m.group);
      });
      quizAt = since;
      placeMarkers(clock, 0);
    }
  }

  /** Vật liệu của vòng dùng chung cho lần đố sau: chỉ bỏ hình. */
  function dropMarker(m: Marker) {
    m.group.removeFromParent();
    m.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  }

  /** Lúc đố: vật làm phương án phải thấy rõ dù nhịp cuối đã cho nó lùi về nền; mưa gió không ai hỏi tới thì ngớt. */
  function calm(asked: string[]) {
    const keep = new Set(asked.map((k) => SHOWN[k]));
    for (const k of keep) if (k) eases[k].goal = Math.max(eases[k].goal, k === "vapor" ? 1 : 0.6);
    for (const k of ["rain", "wind", "bolt"] as const) if (!keep.has(k)) eases[k].goal = 0;
    // tạnh rồi thì mây cũng nhẹ bớt, không át các vật đang hỏi
    if (!keep.has("rain")) eases.dark.goal = Math.min(eases.dark.goal, 0.4);
  }

  function placeMarkers(t: number, dt: number) {
    const fade = (x: number, goal: number) => (ctx.still ? goal : x + (goal - x) * (1 - Math.exp(-dt * 4)));
    hush = fade(hush, markers.length ? (solved ? 0.45 : 1) : 0);
    air.uHush.value = hush;
    const joy = solved ? Math.exp(-(t - solvedAt) * 0.9) : 0;
    let steam = 0;
    let pool = 0;
    markers.forEach((m, i) => {
      m.group.position.copy(m.spot.at);
      m.group.position.z += m.spot.pool ? 0 : 0.25;
      // từng vật được mời một: nhún lên, sáng hơn hai vật kia
      const turn = (t * 0.7) % markers.length;
      const call = ctx.still || solved ? 0 : Math.max(0, Math.sin(clamp(turn - i) * Math.PI));
      const press = Math.max(0, 1 - (t - m.touchedAt) / 0.5);
      let size = 1 + 0.12 * call - 0.12 * press * Math.cos((1 - press) * 12);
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
      const shown = solved && !right ? size : 1;
      if (m.key === "steam") steam = shown;
      m.group.position.x += shake;
      m.group.scale.setScalar(Math.max(0.001, size));
      m.group.visible = size > 0.02;
      air.uAsk.value[i]!.set(...toWorld(m.spot.at).toArray(), m.spot.r * Math.max(1, (m.spot.wide ?? 1) * 0.9));
      air.uLit.value.setComponent(i, lit);
      const water = place?.water;
      if (m.spot.pool && water) {
        pool = shown;
        const [rx, rz] = m.spot.pool;
        const swell = 1 + 0.05 * call + (right ? 0.12 * joy : 0);
        water.pool.value.set(m.spot.at.x + shake, m.spot.at.z, rx * swell, rz * swell);
        water.call.value.y = lit;
      }
    });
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
        ...markers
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
      if (m && !solved) m.verdict = { correct, at: clock };
      if (!first) return;
      solved = true;
      solvedAt = clock;
      ctx.annie.play("cheer", false, () => undefined);
      ctx.invalidate();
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
      if (markers.length) mood.orbit = mood.lunar = 0;

      air.uTime.value = still ? 0 : t;
      air.uWarm.value = mood.warm;
      air.uSnow.value = mood.cover;
      air.uWet.value = clamp(mood.rain);
      air.uWind.value = still ? 0 : mood.wind;
      night.set(mood.night, ss(0.25, 1, mood.warm));

      const joy = placeMarkers(t, dt);
      sky?.tick(t, dt, mood, still, since, active, { show: asking, joy });
      if (space) {
        space.update(t, dt, mood, still, markers.length > 0);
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
    const quizzing = markers.length > 0 || !!row?.isOpen;
    const at = toWorld(spot.at);
    ctx.annie.lookAt(quizzing || since > BEAT_S * 0.85 ? null : at);
    const point = !quizzing && !rainy && since > 0.25 && since < POINT_S;
    if (point) ctx.annie.pointAt(at);
    else if (pointing) ctx.annie.pointAt(null);
    pointing = point;
  }

  return set;
}
