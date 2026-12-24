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
import { airy, createAir, halo, type Air } from "./nature-air";
import { makeBolt, makePrism, makeRain, makeSnow, makeVapor, makeWind } from "./nature-fx";
import { makeTray, trayMaterial } from "./nature-land";
import { LANDS, type Place, type Spot } from "./nature-places";
import { BEAT_S, moodAt, type Mood, type MoodKey, type Scene } from "./nature-plan";
import { HOOP, makeBeam, makeCloud, makeHoop, makeMoon, makeNight, makeRainbow, makeStars, makeSun, onHoop, starSpots } from "./nature-sky";
import { SPACE, makeSpace, type Space } from "./nature-space";
import { stageMaterials } from "./common";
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
}
const LAYOUTS: Record<DeskLayout, Layout> = {
  wide: { center: V(1.75, 0, -0.2), annie: { at: V(-4.25, 0, 1.0), yaw: 0.3, scale: 1.0 }, pitch: 0.29, quizGap: 2.1, quizPitch: 0.42 },
  tall: { center: V(0, 0, -1), annie: { at: V(-2.2, 0, 6.4), yaw: 0.22, scale: 0.98 }, pitch: 0.42, quizGap: 2.4, quizPitch: 0.5 },
  slim: { center: V(0, 0, -1), annie: { at: V(-1.9, 0, 7.6), yaw: 0.2, scale: 1.24 }, pitch: 0.46, quizGap: 2.4, quizPitch: 0.5 },
};

/** Tốc độ về đích của từng yếu tố (1/giây); vắng mặt = 2,2. */
const RATE: Partial<Record<MoodKey, number>> = { sunDeg: 1.25, moonDeg: 1.25, night: 1.5, warm: 1.4, cloud: 1.5, cloudX: 1.1, dark: 1.1, cover: 0.55, bow: 0.95, rain: 2.6, vapor: 1.8, prism: 3 };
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
  const top = V(-0.98, 3.35, -0.12);
  const curve = new THREE.CatmullRomCurve3([V(0, -0.35, 0), V(0.06, 0.8, 0.02), V(-0.05, 2.1, -0.02), top.clone().add(V(0.25, -0.35, 0)), top]);
  parts.add(new THREE.TubeGeometry(curve, 24, 0.062, 9, false), 0x7f9f48);
  parts.add(new THREE.SphereGeometry(0.075, 14, 10), 0x7f9f48, { p: [0, -0.35, 0] });
  const seg = 72;
  const rows = 9;
  const R = 1.62;
  const pos: number[] = [];
  const idx: number[] = [];
  const at = (u: number, a: number, under: boolean): [number, number, number] => {
    const frill = 0.075 * Math.sin(a * 9 + 0.6) + 0.05 * Math.sin(a * 5);
    const r = R * u * (1 + 0.035 * Math.sin(a * 9) * u);
    const y = -0.5 * u * u + frill * ss(0.45, 1, u) - 0.02 * Math.cos(a * 18) * ss(0.05, 0.4, u) * (1 - 0.4 * u) + (under ? -0.055 * Math.sqrt(Math.max(0, 1 - u ** 10)) : 0);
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

interface Marker {
  spot: Spot;
  key: string;
  index: number;
  group: THREE.Group;
  ring: THREE.Group;
  glow: ReturnType<typeof halo>;
  touchedAt: number;
  bodyScale: number;
  verdict: { correct: boolean; at: number } | null;
}

/** Vòng gỗ sơn vàng treo quanh vật bé chọn được. */
function makeMarker(air: Air, spot: Spot, key: string, index: number): Marker {
  const group = new THREE.Group();
  const ring = new THREE.Group();
  const wide = spot.wide ?? 1;
  const loop = new THREE.CatmullRomCurve3(Array.from({ length: 32 }, (_, i) => V(Math.cos((i / 16) * Math.PI) * spot.r * wide, Math.sin((i / 16) * Math.PI) * spot.r, 0)), true);
  const parts = new Parts().add(new THREE.TubeGeometry(loop, 64, 0.042, 8, true), 0xffc94a);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.add(new THREE.SphereGeometry(0.075, 12, 8), i % 2 ? 0xe8604a : 0xfff3df, { p: [Math.cos(a) * spot.r * wide, Math.sin(a) * spot.r, 0] });
  }
  const mat = airy(craft({ rough: 0.45, grain: 0.06, bump: 0, rim: 0.4 }), air, { glows: true, extra: { key: "marker", light: "outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.2, .55);" } });
  // nổi trước vật, không bị đất hay tán cây cắt ngang vòng
  mat.depthTest = false;
  mat.transparent = true;
  const mesh = parts.mesh(mat, ring, false, false);
  mesh.renderOrder = 20;
  const glow = halo(0xffd36a, spot.r * 1.7, 0.4);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(spot.r * 0.96, 12, 8).scale(wide, 1, 1), new THREE.MeshBasicMaterial({ visible: false }));
  group.add(ring, glow, hit);
  return { spot, key, index, group, ring, glow, touchedAt: -9, bodyScale: spot.body?.scale.x ?? 1, verdict: null };
}

/** Chỗ của các vật trên trời, tính theo khung hình hiện tại. */
interface Sky {
  spots: Record<string, Spot>;
  tick(t: number, dt: number, m: Mood, still: boolean, since: number, active: Set<string>): void;
}

function makeSky(air: Air, place: Place, name: NatureStage["place"], parent: THREE.Group, hasSun: boolean): Sky {
  const sky = new THREE.Group();
  const fx = new THREE.Group();
  parent.add(sky, fx);
  const cloudY = name === "garden" || name === "pond" ? 4.72 : 4.35;
  if (hasSun) sky.add(makeHoop(air));

  const sun = makeSun(air);
  const moon = makeMoon(air);
  const stars = makeStars(air, starSpots(26));
  const cloud = makeCloud(air);
  const bow = makeRainbow(air, 2.25, 0.125);
  bow.group.position.set(0.35, name === "coast" ? 1.15 : name === "meadow" ? 1.35 : 1.85, name === "coast" ? -0.6 : -1.15);
  const beam = makeBeam();
  sky.add(sun.group, moon.group, stars.mesh, cloud.group, bow.group, beam.mesh);

  const rain = makeRain(air, place.surface, (x, z) => place.shape.level !== undefined && place.land.height(x, z) < place.shape.level);
  const snow = makeSnow(air, place.surface);
  const wind = makeWind(air);
  const bolt = makeBolt(air);
  const prism = makePrism(air);
  const drop = V(-0.35, name === "coast" ? 3.0 : 3.05, 0.9);
  prism.group.position.copy(drop);
  fx.add(rain.group, snow.group, wind.group, bolt.mesh, prism.group);
  const vapor = place.vapor ? makeVapor(air) : null;
  if (vapor) fx.add(vapor.group);

  const world = V();
  const spots: Record<string, Spot> = {
    sun: { at: V(), r: 0.86, body: sun.spin },
    moon: { at: V(), r: 0.62, body: moon.spin },
    cloud: { at: V(), r: 1.02, wide: 1.85, body: cloud.mesh },
    rain: { at: V(), r: 0.6 },
    snow: { at: V(), r: 0.6 },
    steam: { at: V(), r: 0.66 },
    rainbow: { at: V(0.35, bow.group.position.y + 1.85, bow.group.position.z), r: 0.55, wide: 1.9 },
    prism: { at: drop, r: 0.6 },
  };

  const aim = place.vapor?.from ?? (place.plant ? place.plant.at.plant : V(-0.4, place.surface(-0.4, 0.6), 0.6));
  // đồng cỏ không có gì để nắng rọi vào riêng: chỉ cần cả cảnh sáng lên
  const beaming = !!place.vapor || !!place.plant;
  return {
    spots,
    tick(t, dt, m, still, since, active) {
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
      cloud.group.position.set(m.cloudX + 0.35 * m.wind, cloudY - 0.26 * m.dark + heave, -0.1);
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
      if (vapor && place.vapor) vapor.update(m.vapor, still ? 4.2 : t, place.vapor.from, place.vapor.spread, V(m.cloudX, cloudY - 0.25, -0.1));

      air.uSunAt.value.copy(sky.localToWorld(world.copy(sun.group.position).multiplyScalar(4).add(V(0, 4, 9))));
      air.uMoonAt.value.copy(sky.localToWorld(world.copy(moon.group.position).multiplyScalar(4).add(V(0, 4, 9))));
      air.uSunGlow.value = sunUp * m.shine * (1 - 0.6 * m.dark);

      spots.sun!.at.copy(sun.group.position);
      spots.moon!.at.copy(moon.group.position);
      spots.cloud!.at.copy(cloud.group.position).add(V(0, 0.08, 0.5));
      spots.rain!.at.set(cloud.group.position.x, mix(base, place.surface(cloud.group.position.x, 0), 0.48), 0.3);
      spots.snow!.at.copy(spots.rain!.at);
      if (place.vapor) spots.steam!.at.copy(place.vapor.from).add(V(0.1, 1.2, 0));
    },
  };
}

export function createNature(shot: StageShot, ctx: DeskSetContext): DeskSet {
  const script = shot.script as NatureScript;
  const { place: name, beats } = script;
  const layout = LAYOUTS[ctx.layout];
  const group = new THREE.Group();
  const stage = new THREE.Group();
  const air = createAir();

  // --------------------------------------------------- dựng cảnh
  const moods = beats.map((_, i) => moodAt(name, beats, i + 1).mood);
  const hasSun = moods.some((m) => m.sun > 0 || m.moon > 0);
  const hasSky = hasSun || moods.some((m) => m.cloud > 0 || m.bow > 0 || m.wind > 0);
  const base = new THREE.Group();
  let place: Place | null = null;
  let space: Space | null = null;
  let sky: Sky | null = null;
  const dims = name === "space" ? SPACE : null;
  if (name === "space") {
    space = makeSpace(air);
    stage.add(space.group);
    const stars = makeStars(air, starSpots(24));
    stars.update(1, 0);
    stage.add(stars.mesh);
  } else {
    place = LANDS[name](air);
    stage.add(place.group);
    sky = makeSky(air, place, name, stage, hasSun);
  }
  const { a, b, n } = dims ?? place!.shape;
  base.add(makeTray(a, b, n, trayMaterial(air)));
  contact(base, [[0.12, 0.12, a + 1.15, b + 1.0, 0.72], [0, b + 0.1, a * 0.9, 0.4, 0.4]]);
  stage.add(base);
  const night = makeNight(layout.center);
  night.mesh.position.set(-layout.center.x, 0, -layout.center.z);
  stage.add(night.mesh);
  // mỗi phần là con trực tiếp của group để lõi cho mọc lên lần lượt
  for (const part of [...stage.children]) {
    part.position.add(layout.center);
    group.add(part);
  }

  const spots: Record<string, Spot> = { ...place?.spots, ...sky?.spots, ...space?.spots };
  if (place?.performer) spots.actor = { at: place.performer.at, r: 0.8 };
  /** Toạ độ trong khay → toạ độ thế giới. */
  const toWorld = (p: THREE.Vector3) => p.clone().add(layout.center);

  // --------------------------------------------------- trạng thái
  let current = shot;
  let step = 0;
  let since = 0;
  let scene: Scene = moodAt(name, beats, 0);
  let active = new Set<string>();
  let pointing = false;
  let glance = 0;
  let leaf: THREE.Group | null = null;
  let holding = false;
  let auto = 1;
  let quizAt = -1;
  let solved = false;
  let clock = 0;

  const first = shot.beat ?? 1;
  const start = first > 1 ? moodAt(name, beats, first - 1).mood : { ...scene.mood, sun: 0, sunDeg: 172, shine: 0, plant: name === "garden" ? -1 : 0 };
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
    since = 0;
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

  // --------------------------------------------------- câu đố bằng vật bày trước khay
  const reel = new Reel(() => ctx.still);
  const quizMaterials = script.quiz?.mode === "props" && script.quiz.choices.length > 1 ? stageMaterials() : null;
  const row = quizMaterials ? new QuizRow(script.quiz!, quizMaterials, reel, ctx.layout, layout.center.x, layout.center.z + b + layout.quizGap) : null;
  if (row) group.add(row.group);

  const bears = beats.some((x) => x.fx?.some((k) => k === "bloom" || k === "fruit"));

  const wanted = () => clamp(current.beat ?? auto, 1, beats.length);

  // --------------------------------------------------- câu đố trong cảnh
  let markers: Marker[] = [];
  const markerRoot = new THREE.Group();
  markerRoot.position.copy(layout.center);
  group.add(markerRoot);

  function openQuiz(open: boolean) {
    if (open && row && !row.isOpen) {
      staging.frame = framing(staging.frame, row.box);
      staging.pitch = layout.quizPitch;
      row.show(() => ctx.invalidate());
      ctx.invalidate();
    }
    const quiz = script.quiz;
    const want = open && quiz?.mode === "scene";
    if (want === markers.length > 0) return;
    if (!want) {
      for (const m of markers) disposeTree(m.group);
      markers = [];
      quizAt = -1;
    } else {
      markers = quiz!.choices.flatMap((c, i) => (c.target && spots[c.target] ? [makeMarker(air, spots[c.target]!, c.target, i)] : []));
      markers.forEach((m) => {
        markerRoot.add(m.group);
        // vật làm phương án thì phải nhìn thấy rõ, dù nhịp cuối đã cho nó lùi về nền
        const k = SHOWN[m.key];
        if (k) eases[k].goal = Math.max(eases[k].goal, 0.6);
      });
      quizAt = since;
      placeMarkers(0);
    }
  }

  function placeMarkers(t: number) {
    markers.forEach((m, i) => {
      m.group.position.copy(m.spot.at);
      m.group.position.z += 0.25;
      // từng vòng nhún một, mời bé lần lượt nhìn từng vật
      const turn = (t * 0.75) % markers.length;
      const beat = ctx.still ? 0 : Math.max(0, Math.sin(clamp(turn - i) * Math.PI));
      const press = Math.max(0, 1 - (t - m.touchedAt) / 0.5);
      let size = 1 + 0.07 * beat - 0.12 * press * Math.cos((1 - press) * 12);
      let shake = 0;
      let glow = 0.25 + 0.3 * beat;
      const v = m.verdict;
      if (v) {
        const u = t - v.at;
        if (v.correct) {
          size *= 1 + 0.16 * Math.exp(-u * 2.2) * Math.abs(Math.sin(u * 7));
          glow = 0.9;
          if (!m.spot.wide) m.ring.rotation.z = 1.2 * ss(0, 1.2, u);
        } else {
          shake = 0.09 * Math.exp(-u * 4.5) * Math.sin(u * 30);
          glow = 0.12;
        }
        if (m.spot.body && v.correct) m.spot.body.scale.setScalar(m.bodyScale * (1 + 0.2 * Math.exp(-u * 1.8) * Math.abs(Math.sin(u * 6))));
      }
      m.group.position.x += shake;
      m.group.scale.setScalar(size);
      m.glow.material.uniforms.uPower!.value = glow;
    });
  }

  const TOYS: Record<string, string> = { boat: "Con thuyền", house: "Ngôi nhà", flower: "Bông hoa" };

  play(first);
  if (shot.quizOpen) openQuiz(true);

  const set: DeskSet = {
    group,
    staging,
    touchables(): DeskTouchable[] {
      if (row?.isOpen) return row.touchables();
      if (markers.length)
        return markers.map((m) => ({
          id: `target-${m.key}`,
          label: script.quiz!.choices[m.index]!.label || DIORAMA_TARGETS[m.key]!.label,
          object: m.group,
          // đã đúng rồi: vẫn nhún khi chạm nhưng không gửi thêm kết quả
          tap: solved ? null : { on: "choice", choice: script.quiz!.choices[m.index]!, index: m.index },
          onTouch: () => void (m.touchedAt = clock),
        }));
      return Object.entries(TOYS).flatMap(([k, label]) => {
        const body = place?.spots[k]?.body;
        return body ? [{ id: `toy-${k}`, label, object: body, tap: null }] : [];
      });
    },
    update(next) {
      if (next.type !== "stage" || next.id !== current.id || next.script?.stage !== "nature" || next.script.place !== name || next.script.beats.length !== beats.length) return false;
      const was = current.beat;
      current = next;
      if (next.beat === null && was !== null) auto = step;
      if (wanted() !== step) play(wanted());
      openQuiz(next.quizOpen);
      return true;
    },
    answer(index, correct) {
      const m = markers.find((x) => x.index === index);
      const first = m ? correct && !solved : (row?.answer(index, correct) ?? false);
      if (m && !solved) m.verdict = { correct, at: clock };
      if (!first) return;
      solved = true;
      ctx.annie.play("cheer", false, () => undefined);
      ctx.invalidate();
    },
    tick(t, dt) {
      const still = ctx.still;
      clock = t;
      since += dt;
      if (current.beat === null && !current.quizOpen && since > BEAT_S && step < beats.length) {
        auto = step + 1;
        play(auto);
      }
      for (const k of Object.keys(eases) as MoodKey[]) {
        eases[k].step(dt, still);
        mood[k] = eases[k].x;
      }
      if (markers.length) mood.orbit = mood.lunar = 0;

      air.uTime.value = still ? 0 : t;
      air.uNight.value = name === "space" ? 0.55 : mood.night;
      air.uWarm.value = mood.warm;
      air.uSnow.value = mood.cover;
      air.uWet.value = clamp(mood.rain);
      air.uWind.value = still ? 0 : mood.wind;
      night.set(mood.night, ss(0.25, 1, mood.warm));

      sky?.tick(t, dt, mood, still, since, active);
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
      placeMarkers(t);
      if (quizAt >= 0 && since - quizAt > 1.6) {
        // vật đã về chỗ: cập nhật lại vùng chạm một lần
        quizAt = -1;
        ctx.invalidate();
      }
      guideAnnie();
    },
    dispose() {
      reel.clear();
      row?.dispose();
      if (quizMaterials) for (const m of Object.values(quizMaterials)) m.dispose();
      place?.performer?.dispose();
      place?.land.field.dispose();
      if (leaf) disposeTree(leaf);
      disposeTree(group);
    },
  };

  /** Annie nhìn theo thứ đang diễn, chỉ tay lúc đầu nhịp, giương lá sen khi mưa tới. */
  function guideAnnie() {
    const rainy = scene.umbrella && mood.rain > 0.12;
    if (rainy !== holding) {
      holding = rainy;
      leaf ??= lotusUmbrella();
      ctx.annie.hold(rainy ? leaf : null);
    }
    const spot = spots[scene.focus] ?? spots.sun ?? spots.tree;
    if (!spot || since < glance) return;
    glance = since + 0.12;
    const asking = markers.length > 0 || !!row?.isOpen;
    const at = toWorld(spot.at);
    ctx.annie.lookAt(asking || since > BEAT_S * 0.85 ? null : at);
    const point = !asking && !rainy && since > 0.25 && since < POINT_S;
    if (point) ctx.annie.pointAt(at);
    else if (pointing) ctx.annie.pointAt(null);
    pointing = point;
  }

  return set;
}
