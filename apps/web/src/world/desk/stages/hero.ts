/** Một vật lớn giữa bàn: đồng hồ kim tự quay, bánh cắt phần bằng nhau, hình khối sáng từng cạnh, hoặc một vật cùng các bộ phận. */
import * as THREE from "three";
import type { HeroStage, StageBase } from "@proannie/edukit/stage";
import { C, Parts, V, contact, craft, lathe, mix, rbox, sph, ss } from "../kit";
import { roundedPoly, slab } from "../props/shapes";
import { Actor, countOff } from "./actor";
import { boxOf, felt, plinth, range, tone, type Show, type Stagehand } from "./common";
import { addNumber } from "./glyphs";
import { EDGE_COLOR, OUTLINES, SHAPE_COLOR, addDisc, edgeBars, polygonSlab } from "./solids";

type Hero = HeroStage["hero"];
type Hand = Stagehand & { script: StageBase & HeroStage };
type Only<K extends Hero["type"]> = Extract<Hero, { type: K }>;

export function createHero(h: Hand): Show {
  const { hero } = h.script;
  switch (hero.type) {
    case "clock":
      return clock(h, hero);
    case "cake":
      return cake(h, hero);
    case "shapes":
      return shapes(h, hero);
    case "thing":
      return thing(h, hero);
  }
}

// ---------------------------------------------------------------- đồng hồ

function clock(h: Hand, hero: Only<"clock">): Show {
  const { area, reel, M, focus } = h;
  const group = new THREE.Group();
  const R = Math.min(2.45, area.half * 0.66);
  const body = new THREE.Group();
  const y = R + 0.36;
  body.position.set(area.cx, y, area.z);
  body.rotation.x = -0.1;
  group.add(body);
  const toFront = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2);
  // thân gỗ, vành sơn, mặt kem: ba mặt tiện lồng nhau, không mặt nào trùng mặt nào
  new Parts()
    .add(toFront(lathe([[0.0001, -0.46], [R * 0.86, -0.46], [R * 0.95, -0.4], [R, -0.28], [R, 0.12], [R * 0.985, 0.2], [R * 0.95, 0.25], [R * 0.905, 0.25], [R * 0.88, 0.2], [R * 0.87, 0.08]], 110, false)), C.oakLight)
    .mesh(M.wood, body);
  const face = new Parts().add(toFront(lathe([[R * 0.875, 0.09], [0.0001, 0.1]], 110, false)), 0xfdf3dc);
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0) continue;
    const a = (i / 60) * Math.PI * 2;
    face.add(sph(0.026, 8, 6), 0xb79a72, { p: [Math.sin(a) * R * 0.82, Math.cos(a) * R * 0.82, 0.1], s: [1, 1, 0.5] });
  }
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    addNumber(face, i, R * (i % 3 ? 0.165 : 0.2), i % 3 ? C.ink : 0xc8452f, [Math.sin(a) * R * 0.7, Math.cos(a) * R * 0.7, 0.1], 0, 0.7);
  }
  face.mesh(M.paint, body, false);
  // chân gỗ, hai tai chuông nhỏ
  const trim = new Parts();
  for (const s of [-1, 1]) {
    trim.add(lathe([[0.0001, 0], [0.2, 0], [0.25, 0.05], [0.2, 0.3], [0.17, 0.62], [0.0001, 0.68]], 26, true, 3), C.walnut, { p: [area.cx + s * R * 0.55, 0, area.z + 0.02], r: [0, 0, s * 0.2] });
  }
  trim.mesh(M.wood, group);
  const bells = new Parts();
  for (const s of [-1, 1]) {
    bells.add(lathe([[0.52, 0], [0.55, 0.04], [0.53, 0.12], [0.42, 0.36], [0.2, 0.5], [0.0001, 0.53]], 40, true, 3), tone(1), { p: [s * R * 0.52, R * 0.86, -0.1], r: [0, 0, -s * 0.54], s: R / 2.45 });
    bells.add(sph(0.1, 16, 12), C.brass, { p: [s * R * 0.665, R * 1.095, -0.1], s: R / 2.45 });
  }
  bells.mesh(M.paint, body);
  contact(group, [[area.cx, area.z + 0.04, R * 0.92, 0.72, 0.66]]);

  const hand = (length: number, width: number, z: number, color: number) => {
    const mat = craft({ rough: 0.34, grain: 0.03, bump: 0, rim: 0.3, emissive: color, emissiveIntensity: 0 });
    const spin = new THREE.Group();
    spin.position.z = z;
    const shape = roundedPoly([[-width, -0.24], [width, -0.24], [width * 0.95, length * 0.74], [width * 1.75, length * 0.72], [0, length], [-width * 1.75, length * 0.72], [-width * 0.95, length * 0.74]], 0.06);
    new Parts().add(slab(shape, 0.1, 0.034, 8, 0.9), color).mesh(mat, spin);
    body.add(spin);
    return { spin, mat, pulse: 0 };
  };
  const minute = hand(R * 0.6, 0.075, 0.27, tone(1));
  const hour = hand(R * 0.42, 0.115, 0.4, tone(0));
  new Parts().add(lathe([[0.17, 0.08], [0.19, 0.12], [0.19, 0.44], [0.15, 0.5], [0.0001, 0.52]], 30, false).rotateX(Math.PI / 2), C.brass).mesh(M.paint, body);

  const goal = (hero.hour % 12) * 60 + hero.minute;
  const set = (m: number) => {
    minute.spin.rotation.z = -(m / 60) * Math.PI * 2;
    hour.spin.rotation.z = -(m / 720) * Math.PI * 2;
  };
  set(0);
  const show = (which: typeof hour) => {
    reel.push({
      dur: 1.3,
      start: () => {
        const tip = V(0, R * 0.45, 0.4).applyEuler(which.spin.rotation).add(V(0, 0, 0));
        focus(body.localToWorld(tip));
      },
      run: (u) => {
        const k = Math.sin(u * Math.PI);
        const beat = 0.5 - 0.5 * Math.cos(u * Math.PI * 6);
        which.mat.emissiveIntensity = 0.55 * k;
        which.spin.scale.setScalar(1 + 0.1 * k * beat);
      },
    });
  };
  let told = false;
  const tell = () => {
    if (told) return;
    told = true;
    reel.push({ dur: 0, end: () => focus(V(area.cx, y, area.z + 0.4)) }, { dur: goal ? 2.6 : 0.4, run: (u) => set(mix(goal ? 0 : -60, goal, ss(0, 1, u))) });
  };
  return {
    group,
    box: boxOf(area.cx, Math.max(R, area.half * 0.7), y + R * 1.18, area.z - 0.8, area.z + 0.9),
    pitch: h.ctx.layout === "wide" ? 0.2 : 0.3,
    beat(i, count) {
      tell();
      if (count === 1) return void (show(hour), show(minute));
      if (i === count - 1) return void (show(hour), show(minute));
      show(i < Math.max(1, count - 2) ? hour : minute);
    },
    recount: () => void (show(hour), show(minute)),
  };
}

// ---------------------------------------------------------------- bánh chia phần

/** Mặt tham số (u, v) có pháp tuyến tính bằng sai phân, nên mép hai miếng bánh cạnh nhau sáng y như nhau. */
function surface(fn: (u: number, v: number) => THREE.Vector3, nu: number, nv: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const e = 1e-3;
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu;
      const v = j / nv;
      const p = fn(u, v);
      const du = fn(u + e, v).sub(fn(u - e, v));
      const dv = fn(u, Math.min(1, v + e)).sub(fn(u, Math.max(0, v - e)));
      const n = dv.cross(du).normalize();
      if (n.lengthSq() < 0.5) n.set(0, 1, 0);
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      if (i < nu && j < nv) {
        const a = j * (nu + 1) + i;
        idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  return g;
}

const ICING = 0xec6f6a;
const VANILLA = 0xfbeccb;
const SPONGE = 0xe9b566;

/** Một miếng bánh góc `span`, đường phân giác hướng +z, mũi ở gốc toạ độ. */
function wedge(R: number, H: number, span: number, parts: number): THREE.BufferGeometry {
  const p = new Parts();
  const around = Math.max(10, Math.round((span / (Math.PI * 2)) * 110));
  const angle = (u: number) => (u - 0.5) * span;
  const polar = (r: number, y: number, a: number) => V(Math.sin(a) * r, y, Math.cos(a) * r);
  // thân kem vani
  p.add(surface((u, v) => polar(R - 0.05 * Math.pow(1 - Math.min(1, v * 8), 2), 0.0 + v * (H - 0.1), angle(1 - u)), around, 8), VANILLA);
  // lớp kem hồng: từ tâm ra mép, bo tròn rồi chảy xuống thành giọt
  const drips = Math.max(1, Math.round(14 / parts));
  const lip = 0.055;
  const drip = (u: number) => {
    const w = 0.5 - 0.5 * Math.cos(u * drips * Math.PI * 2);
    return H * (0.72 - 0.34 * Math.pow(w, 1.6) * (0.86 + 0.14 * Math.cos(u * drips * 2 + 1)));
  };
  p.add(
    surface((u, v) => {
      const a = angle(u);
      const low = drip(u);
      const bend = 0.16;
      if (v < 0.4) return polar((v / 0.4) * (R + lip - bend), H, a);
      if (v < 0.62) {
        const t = ((v - 0.4) / 0.22) * (Math.PI / 2);
        return polar(R + lip - bend + Math.sin(t) * bend, H - bend + Math.cos(t) * bend, a);
      }
      if (v < 0.88) return polar(R + lip, mix(H - bend, low + lip, (v - 0.62) / 0.26), a);
      const t = ((v - 0.88) / 0.12) * (Math.PI / 2);
      return polar(R + Math.cos(t) * lip, low + lip - Math.sin(t) * lip, a);
    }, Math.round(around * 1.5), 24),
    ICING,
  );
  // hai mặt cắt: bánh, mứt, bánh; quanh là kem vani và lớp phủ, viền ngoài đi đúng theo mặt cong của bánh nên không hở góc
  const low = drip(0);
  const inner = R - 0.07;
  const bend = 0.16;
  const quarter = (cx: number, cy: number, r: number, from: number) => range(9).map((i) => new THREE.Vector2(cx + Math.cos(from - (i / 8) * (Math.PI / 2)) * r, cy + Math.sin(from - (i / 8) * (Math.PI / 2)) * r));
  const icing = [
    new THREE.Vector2(0, H - 0.1), new THREE.Vector2(0, H),
    ...quarter(R + lip - bend, H - bend, bend, Math.PI / 2),
    ...quarter(R, low + lip, lip, 0),
    new THREE.Vector2(inner, low), new THREE.Vector2(inner, H - 0.1),
  ];
  const cream = [
    new THREE.Vector2(inner, 0),
    ...range(6).map((i) => new THREE.Vector2(R - 0.05 * Math.pow(1 - i / 5, 2), ((H - 0.1) * i) / 40)),
    new THREE.Vector2(R, low), new THREE.Vector2(inner, low),
  ];
  for (const s of [-1, 1]) {
    const cut = (g: THREE.BufferGeometry, color: number) => {
      // mặt phẳng dựng theo +x; một bên quay lưng nên lật lại
      if (s > 0) flip(g);
      p.add(g.rotateY((s * span) / 2 - Math.PI / 2), color);
    };
    for (const [y0, y1, color] of [[0, H * 0.4, SPONGE], [H * 0.4, H * 0.52, 0xd9554c], [H * 0.52, H - 0.1, SPONGE]] as const) {
      cut(new THREE.PlaneGeometry(inner, y1 - y0, 6, 1).translate(inner / 2, (y0 + y1) / 2, 0), color);
    }
    cut(new THREE.ShapeGeometry(new THREE.Shape(icing)), ICING);
    cut(new THREE.ShapeGeometry(new THREE.Shape(cream)), VANILLA);
  }
  // mỗi phần một bông kem và một quả dâu: phần nào cũng y như nhau
  const rr = R * (parts <= 2 ? 0.52 : 0.66);
  const k = parts > 8 ? 0.85 : 1.45;
  p.add(lathe([[0.27, H - 0.02], [0.3, H + 0.05], [0.24, H + 0.13], [0.2, H + 0.14], [0.2, H + 0.18], [0.12, H + 0.26], [0.0001, H + 0.28]].map(([r, y]) => [r! * k, H + (y! - H) * k] as [number, number]), 30, true, 3), 0xfff6e4, { p: [0, 0, rr] });
  // dâu tây: vai rộng, chóp nhọn hướng lên, lấm tấm hạt
  const berry: [number, number][] = [[0.0001, -0.01], [0.1, 0], [0.17, 0.06], [0.175, 0.13], [0.13, 0.26], [0.06, 0.36], [0.0001, 0.395]];
  p.add(lathe(berry.map(([r, y]) => [r * k, y * k] as [number, number]), parts > 6 ? 16 : 26, true, parts > 6 ? 2 : 3), 0xd8382f, { p: [0, H + 0.19 * k, rr] });
  for (let i = 0; i < (parts > 6 ? 6 : 12); i++) {
    const y = [0.12, 0.2, 0.28][i % 3]!;
    const r = [0.178, 0.158, 0.118][i % 3]!;
    const a = i * 2.4;
    p.add(sph(0.013 * k, 6, 4), 0xffd98a, { p: [Math.sin(a) * r * k, H + (0.19 + y) * k, rr + Math.cos(a) * r * k], s: [1, 1.5, 1] });
  }
  const g = p.geometry();
  g.computeBoundingBox();
  return g;
}

function flip(g: THREE.BufferGeometry): void {
  const i = g.index!;
  for (let k = 0; k < i.count; k += 3) {
    const a = i.getX(k);
    i.setX(k, i.getX(k + 1));
    i.setX(k + 1, a);
  }
  const n = g.attributes.normal as THREE.BufferAttribute;
  for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k));
}

function cake(h: Hand, hero: Only<"cake">): Show {
  const { area, reel, M, focus } = h;
  const group = new THREE.Group();
  const { parts, taken } = hero;
  const R = Math.min(2.25, area.half * 0.56);
  const H = 1.25;
  const at = V(area.cx, 0, area.z - 0.1);
  const top = 0.3;
  const stand = new THREE.Group();
  const S = R + 0.72;
  new Parts()
    .add(lathe([[0.0001, 0.02], [S * 0.6, 0.02], [S * 0.62, 0.06], [S * 0.93, 0.13], [S * 0.985, 0.2], [S, 0.27], [S * 0.985, 0.33], [S * 0.95, 0.325], [S * 0.9, 0.29], [0.0001, 0.28]], 110, false), (q) => new THREE.Color(Math.hypot(q.x, q.z) > S * 0.93 && q.y > 0.14 ? 0x6fa3b5 : 0xfdf4e2))
    .mesh(M.ceramic, stand);
  contact(stand, [[0.05, 0.07, S * 1.08, S * 1.04, 0.64]]);
  stand.position.copy(at);
  group.add(stand);

  const span = (Math.PI * 2) / parts;
  const geo = wedge(R, H, span, parts);
  // phần được lấy quay về phía bé: canh giữa cụm phần lấy vào hướng +z
  const first = -((Math.max(1, taken) - 1) / 2) * span;
  const wedges = range(parts).map((i) => {
    const a = first + i * span;
    const turn = new THREE.Group();
    turn.position.copy(at).setY(top);
    turn.rotation.y = a;
    const m = new THREE.Mesh(geo, M.paint);
    m.castShadow = m.receiveShadow = true;
    const actor = new Actor(m, V(R, H, R));
    turn.add(actor.root);
    group.add(turn);
    return actor;
  });
  let gap = 0;
  const open = (g: number) => {
    gap = g;
    wedges.forEach((w) => (w.root.position.z = g / Math.max(0.3, Math.sin(span / 2))));
  };

  // dao gỗ xắn bánh: lưỡi bo tròn, an toàn
  const knife = new THREE.Group();
  const blade = roundedPoly([[0, 0], [R * 1.02, 0], [R * 1.08, 0.24], [R * 1.02, 0.5], [0, 0.42]], 0.12);
  const kp = new Parts().add(slab(blade, 0.07, 0.028, 8, 0.9), 0xf0d2a0);
  kp.add(rbox(1.15, 0.24, 0.2, 0.09, 4), tone(1), { p: [R * 1.08 + 0.42, 0.36, 0], r: [0, 0, 0.12] });
  kp.mesh(M.wood, knife);
  knife.visible = false;
  knife.position.copy(at);
  group.add(knife);

  let cut = false;
  const slice = () => {
    if (cut) return;
    cut = true;
    reel.push({ dur: 0, end: () => focus(at.clone().setY(1.2)) });
    const dur = Math.min(0.62, 2.7 / parts);
    for (let i = 0; i < parts; i++) {
      const a = first + (i + 0.5) * span;
      reel.push({
        dur,
        start: () => {
          knife.visible = true;
          knife.rotation.y = a - Math.PI / 2;
        },
        run: (u) => {
          knife.position.y = top + 0.08 + (H + 0.7) * (1 - ss(0, 0.5, u) + ss(0.55, 1, u));
          if (u > 0.4) open(Math.max(gap, mix((i / parts) * 0.09, ((i + 1) / parts) * 0.09, ss(0.4, 0.7, u))));
        },
      });
    }
    reel.push({ dur: 0, end: () => (knife.visible = false) });
  };
  let whole = false;
  /** Nhịp đầu: cái bánh còn nguyên, cả bánh cùng nhún chào. */
  const greet = () => {
    if (whole) return;
    whole = true;
    reel.push(
      { dur: 0, end: () => focus(at.clone().setY(1.2)) },
      { dur: 0.55, run: (u) => wedges.forEach((w) => (w.root.position.y = 0.5 * 4 * u * (1 - u))), end: () => wedges.forEach((w) => w.thud(0.5)) },
    );
  };
  let served = false;
  const serve = () => {
    if (served || !taken) return;
    served = true;
    reel.push({ dur: 0, end: () => focus(at.clone().add(V(0, 0.9, R))) });
    for (let i = 0; i < taken; i++) {
      const w = wedges[i]!;
      let z = 0;
      reel.push({
        dur: Math.min(0.9, 2.4 / taken),
        start: () => (z = w.root.position.z),
        run: (u) => {
          w.root.position.z = z + (taken === parts ? 0.12 : 0.62) * ss(0.1, 0.9, u);
          w.root.position.y = 0.34 * Math.sin(Math.PI * u);
        },
        end: () => w.thud(0.5),
      });
    }
  };
  return {
    group,
    box: boxOf(at.x, Math.max(S, area.half * 0.72), top + H + 0.7, at.z - S, at.z + S),
    pitch: 0.46,
    beat(i, count) {
      // đủ ba nhịp: nguyên cái → cắt đều → lấy phần
      if (i === 0 && count > 2) return greet();
      const again = cut && served;
      slice();
      if (i === count - 1 || i > 1) serve();
      if (again) countOff(reel, i === count - 1 ? wedges.slice(0, Math.max(1, taken)) : wedges, 2.4, 0.24);
    },
    recount: () => countOff(reel, wedges, 3, 0.26),
    tick: (_t, dt) => wedges.forEach((w) => w.tick(dt)),
  };
}

// ---------------------------------------------------------------- hình khối

function shapes(h: Hand, hero: Only<"shapes">): Show {
  const { area, reel, M, focus } = h;
  const group = new THREE.Group();
  const keys = hero.shapes;
  const n = keys.length;
  const alone = n === 1;
  // chừa chỗ cho tay Annie ở bên trái
  const room = h.ctx.layout === "wide" && !alone ? 0.8 : 0;
  const cx = area.cx + room / 2;
  const step = (area.half * 2 - room) / n;
  const scale = alone ? Math.min(1.75, area.half * 0.42) : Math.min(1.3, (step * 0.92) / 2.5);
  const bars: { mat: THREE.MeshStandardMaterial; mid: THREE.Vector3; mesh: THREE.Object3D }[][] = [];
  const base = 0.3;
  let tallest = 0;
  const actors = keys.map((key, i) => {
    const holder = new THREE.Group();
    const mine: (typeof bars)[number] = [];
    let height = 2 * scale;
    let width = 2 * scale;
    let actor: Actor;
    const outline = OUTLINES[key];
    const color = SHAPE_COLOR[key];
    if (outline && color !== undefined) {
      new Parts().add(polygonSlab(outline), color).mesh(M.paint, holder);
      // thanh cạnh sáng lên từng cái để đếm
      for (const { geo, at } of edgeBars(outline)) {
        const mat = craft({ rough: 0.4, grain: 0.03, bump: 0, rim: 0.3, emissive: 0xffc04a, emissiveIntensity: 0 });
        const m = new Parts().add(geo, EDGE_COLOR).mesh(mat, holder, false);
        m.position.set(...at);
        mine.push({ mat, mid: V(at[0] * scale, at[1] * scale + base, 0.4), mesh: m });
      }
      holder.scale.setScalar(scale);
      width = (Math.max(...outline.map((q) => q[0])) - Math.min(...outline.map((q) => q[0]))) * scale;
      height = Math.max(...outline.map((q) => q[1])) * scale;
      actor = new Actor(holder, V(width, height, 0.52 * scale));
    } else if (key === "circle") {
      const p = new Parts();
      addDisc(p);
      p.mesh(M.paint, holder);
      holder.position.y = scale;
      holder.scale.setScalar(scale);
      const wrap = new THREE.Group();
      wrap.add(holder);
      actor = new Actor(wrap, V(2 * scale, 2 * scale, 0.52 * scale));
    } else {
      const size = 2.1 * scale;
      actor = Actor.prop(key, { size, detail: alone ? 2 : 1 });
      width = actor.size.x;
      height = actor.size.y;
    }
    bars.push(mine);
    tallest = Math.max(tallest, height);
    const x = cx + (i - (n - 1) / 2) * step;
    actor.at(x, base, area.z).hide();
    actor.root.rotation.y = alone ? -0.14 : 0;
    // máng gỗ giữ hình đứng thẳng
    const stand = new THREE.Group();
    const w = Math.max(width * 0.78, 1);
    new Parts()
      .add(rbox(w, base, 1.15 * Math.max(0.8, scale), 0.09, 4), C.oakLight, { p: [0, base / 2, 0] }, 0.1)
      .add(rbox(w * 0.98, 0.17, 0.15, 0.06, 3), C.oak, { p: [0, base + 0.04, 0.36 * scale] })
      .add(rbox(w * 0.98, 0.17, 0.15, 0.06, 3), C.oak, { p: [0, base + 0.04, -0.36 * scale] })
      .mesh(M.wood, stand);
    contact(stand, [[0.04, 0.05, w * 0.62, 0.86 * scale, 0.64]]);
    stand.position.set(x, 0, area.z);
    stand.rotation.y = actor.root.rotation.y;
    group.add(stand, actor.root);
    return actor;
  });

  const light = (i: number, budget: number) => {
    const list = bars[i]!;
    const a = actors[i]!;
    if (!list.length) {
      // hình tròn không có cạnh nào: lăn qua lăn lại cho thấy tròn đều; vật khác thì nhún
      const wheel = keys[i] === "circle" ? a.body.children[0]!.children[0]! : null;
      if (!wheel) return reel.push(a.hop(0.5, 0.4));
      const x = a.root.position.x;
      const travel = Math.min(0.42, step * 0.12);
      reel.push({ dur: Math.min(1.7, budget), run: (u) => {
        const s = travel * Math.sin(u * Math.PI * 2) * ss(0, 0.1, u) * ss(1, 0.9, u);
        a.root.position.x = x + s;
        wheel.rotation.z = -s / scale;
      } });
      return;
    }
    const dur = Math.min(0.75, budget / list.length);
    for (const bar of list) {
      reel.push({
        dur,
        start: () => focus(bar.mid.clone().add(V(a.root.position.x, 0, area.z))),
        run: (u) => {
          const k = ss(0, 0.35, u);
          bar.mat.emissiveIntensity = 0.95 * k;
          bar.mesh.scale.set(1 + 0.05 * k, 1 + 0.05 * k, 1 + 0.5 * Math.sin(u * Math.PI));
        },
      });
    }
    reel.push({ dur: 0.5 }, { dur: 0.35, run: (u) => list.forEach((b) => (b.mat.emissiveIntensity = 0.95 * (1 - 0.72 * u))) });
  };
  const seen = new Set<number>();
  return {
    group,
    box: boxOf(area.cx, Math.max(area.half * (alone ? 0.6 : 0.95), 1), base + tallest + 0.15, area.z - 0.8, area.z + 0.8),
    pitch: h.ctx.layout === "wide" ? 0.22 : 0.32,
    beat(i, count) {
      const want = i === count - 1 ? range(n) : h.script.beats[i]!.items;
      const fresh = want.filter((k) => !seen.has(k));
      for (const k of fresh) {
        seen.add(k);
        reel.push({ dur: 0, end: () => focus(V(actors[k]!.root.position.x, base + tallest / 2, area.z)) }, actors[k]!.drop(0.55, 2.4));
        light(k, 2.6 / fresh.length);
      }
      if (!fresh.length) want.forEach((k) => light(k, 2.6 / want.length));
    },
    recount: () => range(n).forEach((k) => light(k, 3 / n)),
    tick: (_t, dt) => actors.forEach((a) => a.tick(dt)),
  };
}

// ---------------------------------------------------------------- một vật và bộ phận

function thing(h: Hand, hero: Only<"thing">): Show {
  const { area, reel, M, focus } = h;
  const group = new THREE.Group();
  const parts = hero.parts;
  const n = parts.length;
  const size = n ? 3.3 : 3.7;
  const base = 0.42;
  const main = Actor.prop(hero.prop, { size, detail: 2 });
  const r = Math.max(main.size.x * 0.56, 1.35);
  const z = area.z - (n ? 0.7 : 0.2);
  const stand = new THREE.Group();
  const p = new Parts();
  plinth(p, r + 0.22, base * 0.52, felt(2));
  p.mesh(M.wood, stand);
  const upper = new Parts();
  plinth(upper, r, base * 0.52, felt(3), [0, base * 0.5, 0]);
  upper.mesh(M.wood, stand);
  contact(stand, [[0.05, 0.06, (r + 0.22) * 1.12, (r + 0.22) * 1.08, 0.66]]);
  stand.position.set(area.cx, 0, z);
  group.add(stand);
  main.at(area.cx, base + 0.04, z).hide();
  group.add(main.root);

  // các bộ phận đứng thành vòng cung phía trước, cùng cỡ, dễ nhìn từng cái
  const step = Math.min(2.2, (area.half * 2) / Math.max(1, n));
  const small = Math.min(1.35, step * 0.72);
  const pr = small * 0.56;
  const row = z + r + 1.1;
  const pads: THREE.Group[] = [];
  const actors = parts.map((key, i) => {
    const c = i - (n - 1) / 2;
    const at = V(area.cx + c * step, 0, row - 0.14 * c * c);
    const s = new THREE.Group();
    const q = new Parts();
    plinth(q, pr, 0.18, felt(i));
    q.mesh(M.wood, s);
    contact(s, [[0.03, 0.04, pr * 1.2, pr * 1.14, 0.6]]);
    s.position.copy(at);
    group.add(s);
    pads.push(s);
    const a = Actor.prop(key, { size: small }).at(at.x, 0.2, at.z).hide();
    group.add(a.root);
    return a;
  });
  const seen = new Set<number>();
  let entered = false;
  let cleared = false;
  return {
    group,
    box: boxOf(area.cx, Math.max((n * step) / 2, r + 0.3, area.half * 0.66), base + main.size.y + 0.1, z - r, n ? row + pr + 0.1 : z + r + 0.3),
    pitch: n ? 0.36 : 0.26,
    beat(i, count) {
      if (!entered) {
        entered = true;
        reel.push({ dur: 0, end: () => focus(V(area.cx, base + main.size.y * 0.6, z)) }, main.drop(0.62, 3));
      } else if (!n) reel.push(main.hop(0.5, 0.4));
      const want = i === count - 1 ? range(n) : h.script.beats[i]!.items.filter((k) => k < n);
      for (const k of want) {
        const a = actors[k]!;
        const again = seen.has(k);
        seen.add(k);
        reel.push({ dur: 0, end: () => focus(a.root.position.clone().setY(0.9)) }, again ? a.hop(0.42, 0.4) : a.pop(0.5), { dur: 0.2 });
      }
    },
    makeRoom(answers) {
      if (!n || !answers.length || !answers.every((k) => parts.includes(k))) return null;
      cleared = true;
      reel.push({
        dur: 0.35,
        run: (u) => [...pads, ...actors.map((a) => a.root)].forEach((o) => o.scale.setScalar(Math.max(0.01, 1 - ss(0, 1, u)))),
        end: () => [...pads, ...actors.map((a) => a.root)].forEach((o) => (o.visible = false)),
      });
      return boxOf(area.cx, Math.max(r + 0.3, area.half * 0.6), base + main.size.y + 0.1, z - r, z + r + 0.3);
    },
    recount: () => countOff(reel, cleared ? [main] : [main, ...actors], 2.4, 0.4),
    tick(_t, dt) {
      main.tick(dt);
      actors.forEach((a) => a.tick(dt));
    },
  };
}
