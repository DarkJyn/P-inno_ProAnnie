/**
 * Đường đi.
 *  số        đá cuội có số, chú ếch nhảy từng viên; mỗi cú nhảy để lại một nhịp cầu nên đếm lại được
 *  câu chuyện  viên bi lăn theo rãnh gỗ, tới đâu vật ở đó mọc lên
 *  chuỗi thức ăn  dải cỏ, con sau nhảy tới bên con trước
 *  vòng lặp    mâm gỗ xoay: vật của nhịp đang kể luôn quay ra trước mặt bé
 */
import * as THREE from "three";
import type { StageBase, TrailStage } from "@proannie/edukit/stage";
import { C, Parts, V, clamp, contact, craft, lathe, mix, rbox, rng, sculpt, sph, ss } from "../kit";
import { roundedPoly, slab, starShape } from "../props/shapes";
import { Actor, countOff } from "./actor";
import { boxOf, felt, plinth, range, tone, type Show, type Stagehand } from "./common";
import { addNumber, numberWidth } from "./glyphs";

type Hand = Stagehand & { script: StageBase & TrailStage };

export function createTrail(h: Hand): Show {
  const { script } = h;
  if (script.nodes.some((n) => n.number !== undefined)) return numbers(h);
  if (script.loop) return carousel(h);
  if (script.kind === "food_chain") return meadow(h);
  return track(h);
}

/** Ngôi sao gỗ sơn vàng cho bước chưa có hình: trung tính, không nhầm với quả trứng hay hòn đá. */
function blankStar(size: number): Actor {
  const g = new THREE.Group();
  const R = size * 0.44;
  const mat = craft({ color: 0xf2b23c, vc: false, rough: 0.36, grain: 0.05, rim: 0.4, rimColor: 0xfff0c8 });
  const m = new THREE.Mesh(slab(starShape(R, R * 0.58, R * 0.16), R * 0.5, R * 0.14, 10, 0.8).translate(0, R * 0.82, 0), mat);
  m.castShadow = m.receiveShadow = true;
  m.rotation.x = -0.08;
  g.add(m);
  return new Actor(g, V(R * 2, R * 1.84, R * 0.5));
}
const actorFor = (prop: string | null, size: number, detail: 0.5 | 1 | 2 = 1): Actor => (prop ? Actor.prop(prop, { size, detail }) : blankStar(size));

// ---------------------------------------------------------------- đường số

function numbers(h: Hand): Show {
  const { script, area, reel, M, focus, ctx } = h;
  const group = new THREE.Group();
  const { hop } = script;
  // điện thoại: chỉ lát đoạn quanh phép nhảy để số đủ to; đường số luôn đi từ trái sang phải
  const near = hop && ctx.layout === "slim" && script.nodes.length > 7;
  const nodes = near
    ? script.nodes.filter((x) => x.number! >= Math.min(hop.from, hop.to) - 1 && x.number! <= Math.max(hop.from, hop.to) + 1)
    : script.nodes;
  const n = nodes.length;
  const rows = !hop && ctx.layout === "slim" && n > 8 ? 2 : 1;
  const cols = Math.ceil(n / rows);
  const step = Math.min(1.5, (area.half * 2) / cols);
  const r = step * 0.445;
  const height = 0.46;
  const rowGap = Math.max(3.1, step * 2.2);
  const spot = (i: number) => {
    const row = Math.floor(i / cols);
    const u = i % cols;
    const wave = rows === 1 ? 0.22 * Math.sin(i * 1.15) : 0;
    return V(area.cx + (u - (cols - 1) / 2) * step, 0, area.z + 0.3 + (rows === 1 ? wave : (row - (rows - 1) / 2) * rowGap));
  };
  const random = rng(17);
  // đá dài về phía bé: con số nằm nửa trước, ếch ngồi nửa sau
  const depth = Math.max(0.98, r * 1.25);
  const top = height;
  const stones = nodes.map((node, i) => {
    const g = new THREE.Group();
    // phiến đá lát: mặt phẳng để số nằm gọn, cạnh bo to như đã mòn; mỗi viên rộng hẹp khác nhau một chút
    const pebble = rbox(r * 2 * (0.95 + 0.05 * random()), height, depth * 2 * (0.93 + 0.07 * random()), Math.min(0.15, r * 0.4), 3).translate(0, height / 2, 0);
    const isEnd = hop && (node.number === hop.from || node.number === hop.to);
    const p = new Parts().add(pebble, isEnd ? 0xf3dcae : [0xb9c3bd, 0xc7c4b4, 0xb2bdc2][i % 3]!, {}, 0.22);
    if (node.number !== undefined) {
      const size = Math.min(0.72, (r * 1.45) / numberWidth(node.number), depth * 0.9);
      addNumber(p, node.number, size, isEnd ? 0xc8452f : C.ink, [0, top + 0.01, depth * 0.42], -Math.PI / 2, 0.7);
    }
    p.mesh(M.wood, g);
    contact(g, [[0.02, 0.03, r * 1.16, depth * 1.12, 0.5, 0.2]]);
    const actor = new Actor(g, V(r * 2, height, depth * 2));
    actor.root.position.copy(spot(i));
    group.add(actor.root);
    return actor;
  });

  // dòng suối dưới chân: nhảy qua từng phiến đá mới có chuyện để kể
  const stream = new THREE.Group();
  const sw = cols * step + 0.9;
  const sd = (rows - 1) * rowGap + depth * 2 + 1.5;
  const middle = V(area.cx, 0, area.z + 0.3);
  const bank = roundedPoly([[-sw / 2, -sd / 2], [sw / 2, -sd / 2], [sw / 2, sd / 2], [-sw / 2, sd / 2]], 1.15);
  const pool = roundedPoly([[-sw / 2 + 0.24, -sd / 2 + 0.24], [sw / 2 - 0.24, -sd / 2 + 0.24], [sw / 2 - 0.24, sd / 2 - 0.24], [-sw / 2 + 0.24, sd / 2 - 0.24]], 0.95);
  new Parts().add(slab(bank, 0.18, 0.07, 24).rotateX(-Math.PI / 2), 0x86aa55, { p: [0, 0.09, 0] }).mesh(M.felt, stream);
  const wet = new Parts().add(slab(pool, 0.06, 0.02, 24).rotateX(-Math.PI / 2), 0x4f9fb8, { p: [0, 0.175, 0] });
  // gợn nước: vài vệt cong mảnh, sáng hơn mặt nước
  for (let i = 0; i < 7; i++) {
    const x = (random() - 0.5) * (sw - 2.4);
    const side = i % 2 ? 1 : -1;
    const y = side * (sd / 2 - 0.42 - random() * 0.12);
    const wave = new THREE.CatmullRomCurve3([V(-0.34, 0, 0), V(-0.12, 0, 0.05), V(0.12, 0, -0.03), V(0.34, 0, 0.02)]);
    wet.add(new THREE.TubeGeometry(wave, 14, 0.022, 6), 0xa9d8dc, { p: [x, 0.206, y], s: [1, 0.5, 1] });
  }
  wet.mesh(M.ceramic, stream);
  contact(stream, [[0.05, 0.05, sw * 0.545, sd * 0.57, 0.55]]);
  stream.position.copy(middle);
  group.add(stream);

  const frogSize = clamp(step * 0.92, 0.6, 1.1);
  const frog = Actor.prop("frog", { size: frogSize }).hide();
  group.add(frog.root);
  const perch = (i: number) => spot(i).add(V(0, top - 0.02, -depth * 0.5));
  const index = (value: number) => Math.max(0, nodes.findIndex((x) => x.number === value));

  // nhịp cầu của từng cú nhảy
  const from = hop ? index(hop.from) : 0;
  const to = hop ? index(hop.to) : n - 1;
  const way = to >= from ? 1 : -1;
  const jumps = Math.abs(to - from);
  const arcMat = craft({ color: tone(0), vc: false, rough: 0.4, grain: 0.04, rim: 0.3 });
  const arcs = range(hop ? jumps : 0).map((k) => {
    const a = perch(from + k * way).setY(top + 0.05);
    const b = perch(from + (k + 1) * way).setY(top + 0.05);
    const rise = 0.42 * step + 0.28;
    const pts = range(15).map((i) => {
      const u = i / 14;
      return a.clone().lerp(b, 0.1 + 0.8 * u).add(V(0, rise * Math.sin(Math.PI * u), 0));
    });
    const p = new Parts().add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, 0.052, 8), 0xffffff);
    for (const end of [pts[0]!, pts[14]!]) p.add(sph(0.052, 8, 6), 0xffffff, { p: [end.x, end.y, end.z] });
    const m = p.mesh(arcMat, group);
    m.visible = false;
    return m;
  });

  let at = -1;
  const place = (i: number) => {
    at = i;
    reel.push({ dur: 0, start: () => frog.root.position.copy(perch(i)), end: () => focus(perch(i).setY(0.9)) }, frog.drop(0.6, 2.4));
    reel.push({ dur: 0, end: () => stones[i]!.thud(0.7) });
  };
  const leapTo = (goal: number, seconds: number) => {
    const count = Math.abs(goal - at);
    if (!count) return;
    const dir = goal > at ? 1 : -1;
    const dur = Math.min(0.62, seconds / count);
    for (let k = 0; k < count; k++) {
      const i = at + (k + 1) * dir;
      const bridge = hop ? arcs[(i - from) * way - 1] : undefined;
      reel.push({ dur: 0, end: () => focus(perch(i).setY(0.9)) }, frog.hopTo(() => perch(i), dur, 0.42 * step + 0.5));
      reel.push({
        dur: 0,
        end: () => {
          stones[i]!.thud(0.6);
          if (bridge) bridge.visible = true;
        },
      });
    }
    at = goal;
  };
  const path = hop ? range(jumps + 1).map((k) => stones[from + k * way]!) : stones;
  const boxHalf = Math.max(sw / 2, area.half * 0.8);
  return {
    group,
    box: boxOf(area.cx, boxHalf, rows === 1 ? 2.3 : 1.9, area.z + 0.3 - sd / 2, area.z + 0.3 + sd / 2),
    pitch: rows === 1 ? 0.56 : 0.62,
    beat(i, count) {
      const items = script.beats[i]!.items;
      const last = i === count - 1;
      if (at < 0) place(hop ? from : (items[0] ?? 0));
      if (hop) {
        if (i > 0 || count === 1) leapTo(to, 3);
        if (last && i > 0) countOff(reel, [frog], 0.5, 0.5);
      } else leapTo(last ? n - 1 : (items[0] ?? 0), 3);
    },
    recount: () => countOff(reel, path.slice(hop ? 1 : 0), 3.4, 0.24),
    tick(_t, dt) {
      frog.tick(dt);
      stones.forEach((s) => s.tick(dt));
    },
  };
}

// ---------------------------------------------------------------- rãnh bi

/** Thanh gỗ có rãnh chạy theo đường cong: mặt cắt bo tròn, hai đầu khép kín. */
function groove(curve: THREE.Curve<THREE.Vector3>, half: number, height: number): THREE.BufferGeometry {
  const w = half;
  const section: [number, number][] = [
    [-w + 0.06, 0], [-w, 0.05], [-w, height - 0.07], [-w + 0.03, height - 0.015], [-w + 0.08, height], [-w * 0.62, height - 0.01], [-w * 0.4, height - 0.09], [0, height - 0.13],
    [w * 0.4, height - 0.09], [w * 0.62, height - 0.01], [w - 0.08, height], [w - 0.03, height - 0.015], [w, height - 0.07], [w, 0.05], [w - 0.06, 0],
  ];
  const along = 90;
  const m = section.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= along; i++) {
    const u = i / along;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const side = V(-t.z, 0, t.x).normalize();
    for (const [x, y] of section) pos.push(p.x + side.x * x, p.y + y, p.z + side.z * x);
    if (i < along) for (let j = 0; j < m - 1; j++) {
      const a = i * m + j;
      idx.push(a, a + 1, a + m, a + 1, a + m + 1, a + m);
    }
  }
  for (const [ring, flip] of [[0, false], [along, true]] as const) {
    const base = pos.length / 3;
    for (let j = 0; j < m; j++) pos.push(pos[(ring * m + j) * 3]!, pos[(ring * m + j) * 3 + 1]!, pos[(ring * m + j) * 3 + 2]!);
    const center = pos.length / 3;
    const p = curve.getPointAt(ring / along);
    pos.push(p.x, p.y + height * 0.35, p.z);
    for (let j = 0; j < m - 1; j++) idx.push(...(flip ? [center, base + j, base + j + 1] : [center, base + j + 1, base + j]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function track(h: Hand): Show {
  const { script, area, reel, M, focus } = h;
  const group = new THREE.Group();
  const n = script.nodes.length;
  const wide = h.ctx.layout === "wide";
  const step = Math.min(3.1, (area.half * 2) / (wide || n <= 3 ? n : Math.ceil(n / 2)));
  const zigzag = !wide && n > 3;
  const cols = zigzag ? Math.ceil(n / 2) : n;
  const size = Math.min(1.95, step * 0.82);
  const r = Math.min(1, step * 0.42);
  const base = 0.26;
  const lineGap = 4.7;
  const spot = (i: number) => {
    const row = zigzag ? Math.floor(i / cols) : 0;
    const here = zigzag ? (row ? n - cols : cols) : n;
    const c = zigzag ? i % cols : i;
    const u = row % 2 ? here - 1 - c : c;
    return V(area.cx + (u - (here - 1) / 2) * step, 0, area.z - 0.5 + (zigzag ? (row - 0.5) * lineGap : 0));
  };
  // rãnh chạy ngay trước các bục
  const ahead = r + 0.6;
  const rail = (i: number) => spot(i).add(V(0, 0, ahead));
  const points: THREE.Vector3[] = [];
  const lead = Math.min(0.9, step * 0.36);
  points.push(rail(0).add(V(-lead, 0, 0.02)));
  range(n).forEach((i) => {
    points.push(rail(i));
    if (zigzag && i === cols - 1) {
      const a = rail(i);
      const b = rail(i + 1);
      points.push(V(Math.max(a.x, b.x) + r * 0.9, 0, mix(a.z, b.z, 0.3)), V(Math.max(a.x, b.x) + r * 0.9, 0, mix(a.z, b.z, 0.68)));
    }
  });
  points.push(rail(n - 1).add(V(zigzag ? -lead : lead, 0, 0.02)));
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const lane = new THREE.Group();
  new Parts().add(groove(curve, 0.34, 0.2), (p) => new THREE.Color(0x5a3520).lerp(new THREE.Color(0xa86f42), ss(0.1, 0.19, p.y))).mesh(M.wood, lane);
  group.add(lane);
  // vị trí của từng bục trên đường cong
  const stops = range(n).map((i) => {
    const goal = rail(i);
    let best = 0;
    let least = Infinity;
    for (let k = 0; k <= 400; k++) {
      const d = curve.getPointAt(k / 400).distanceToSquared(goal);
      if (d < least) [least, best] = [d, k / 400];
    }
    return best;
  });
  const actors = script.nodes.map((node, i) => {
    const s = spot(i);
    const stand = new THREE.Group();
    const p = new Parts();
    plinth(p, r, base, felt(i));
    p.mesh(M.wood, stand);
    contact(stand, [[0.04, 0.05, r * 1.18, r * 1.12, 0.62]]);
    stand.position.copy(s);
    group.add(stand);
    const a = actorFor(node.prop, size).at(s.x, base + 0.02, s.z).hide();
    group.add(a.root);
    return a;
  });

  const R = 0.27;
  const ball = new THREE.Mesh(sph(R, 28, 20), craft({ color: tone(0), vc: false, rough: 0.16, grain: 0, bump: 0, rim: 0.35, env: 1.4 }));
  ball.castShadow = true;
  const cart = new THREE.Group();
  cart.add(ball);
  group.add(cart);
  let u = 0;
  const seat = (v: number) => {
    const p = curve.getPointAt(clamp(v));
    const t = curve.getTangentAt(clamp(v));
    const moved = (v - u) * curve.getLength();
    ball.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(V(t.z, 0, -t.x).normalize(), moved / R));
    u = v;
    cart.position.set(p.x, 0.075 + R, p.z);
  };
  seat(0);
  const rollTo = (i: number, seconds: number) => {
    let a = 0;
    reel.push({ dur: 0, end: () => focus(rail(i).setY(0.5)) }, { dur: seconds, start: () => (a = u), run: (k) => seat(mix(a, stops[i]!, ss(0, 1, k))) });
  };
  const seen = new Set<number>();
  const zs = range(n).map((i) => spot(i).z);
  const turnX = zigzag ? r * 0.9 + 0.3 : 0;
  const half = Math.max((cols * step) / 2 + turnX * 0.5, area.half * 0.8);
  return {
    group,
    box: boxOf(area.cx, half, base + Math.max(...actors.map((a) => a.size.y)) + 0.1, Math.min(...zs) - r, Math.max(...zs) + ahead + 0.3),
    pitch: zigzag ? 0.56 : 0.46,
    beat(i, count) {
      const want = i === count - 1 ? range(n).filter((k) => !seen.has(k) || script.beats[i]!.items.includes(k)) : script.beats[i]!.items;
      for (const k of want) {
        rollTo(k, seen.has(k) ? 0.6 : 1);
        const a = actors[k]!;
        if (seen.has(k)) reel.push(a.hop(0.45, 0.45));
        else reel.push(a.pop(0.5), { dur: 0, end: () => focus(a.root.position.clone().setY(1.1)) });
        seen.add(k);
      }
    },
    recount: () => countOff(reel, actors, 2.4, 0.4),
    tick: (_t, dt) => actors.forEach((a) => a.tick(dt)),
  };
}

// ---------------------------------------------------------------- dải cỏ của chuỗi thức ăn

function meadow(h: Hand): Show {
  const { script, area, reel, M, focus } = h;
  const group = new THREE.Group();
  const n = script.nodes.length;
  const step = Math.min(2.9, (area.half * 2 - 0.8) / n);
  const size = Math.min(2.45, step * 0.96);
  const w = n * step + 0.9;
  const d = 2.5;
  const turf = new THREE.Group();
  const random = rng(23);
  const top = 0.3;
  // gò cỏ liền một khối, mép lượn
  const dark = new THREE.Color(0x5b8a45);
  const light = new THREE.Color(0x9cc065);
  const mound = sculpt((q) => {
    const a = Math.atan2(q.z, q.x);
    const wob = 1 + 0.03 * Math.sin(a * 5 + 1) + 0.02 * Math.sin(a * 9);
    const side = Math.pow(1 - Math.pow(Math.abs(q.y), 2.4), 0.45);
    const len = Math.hypot(q.x, q.z) || 1;
    // hình viên thuốc: hai đầu là hai nửa vòng tròn đầy đặn
    const c = q.x / len;
    const s = q.z / len;
    const x = (w / 2 - d * 0.36) * Math.sin((c * Math.PI) / 2) + d * 0.36 * c;
    return V(x * side, top / 2 + (Math.sign(q.y) * Math.pow(Math.abs(q.y), 0.6) * top) / 2, s * side * (d / 2) * wob);
  }, 110, 36);
  new Parts().add(mound, (p) => dark.clone().lerp(light, ss(0.05, top, p.y))).mesh(M.felt, turf);
  // vài khóm cỏ, hoa ở mép sau và hai đầu, không chen vào chỗ đứng
  const tufts = new Parts();
  for (let i = 0; i < 13; i++) {
    const x = (random() - 0.5) * (w - 1.2);
    const z = -d * (0.3 + 0.1 * random());
    for (let b = 0; b < 4; b++) {
      const lean = (b - 1.5) * 0.3 + (random() - 0.5) * 0.2;
      const tall = 0.24 + random() * 0.2;
      tufts.add(lathe([[0.0001, 0], [0.045, 0.03], [0.04, tall * 0.5], [0.0001, tall]], 7, true, 2), b % 2 ? 0x6b9c4c : 0x86b356, { p: [x + b * 0.05 - 0.08, top - 0.05, z], r: [0, 0, -lean] });
    }
    if (i % 4 === 0) {
      tufts.add(sph(0.07, 10, 8), 0xfff3dc, { p: [x + 0.25, top + 0.12, z + 0.1] }).add(sph(0.04, 8, 6), C.mustard, { p: [x + 0.25, top + 0.15, z + 0.155] });
    }
  }
  tufts.mesh(M.felt, turf);
  contact(turf, [[0.05, 0.06, w * 0.56, d * 0.6, 0.62]]);
  turf.position.set(area.cx, 0, area.z);
  group.add(turf);

  const home = (i: number) => V(area.cx + (i - (n - 1) / 2) * step, top - 0.015, area.z + 0.2);
  const actors = script.nodes.map((node) => {
    const a = actorFor(node.prop, size).hide();
    group.add(a.root);
    return a;
  });
  const seen = new Set<number>();
  return {
    group,
    box: boxOf(area.cx, Math.max(w / 2, area.half * 0.85), top + Math.max(...actors.map((a) => a.size.y)) + 0.2, area.z - d / 2, area.z + d / 2 + 0.1),
    pitch: 0.32,
    beat(i, count) {
      const want = i === count - 1 ? range(n).filter((k) => !seen.has(k) || script.beats[i]!.items.includes(k)) : script.beats[i]!.items;
      for (const k of want) {
        const a = actors[k]!;
        const goal = home(k);
        reel.push({ dur: 0, end: () => focus(goal.clone().setY(1.1)) });
        if (seen.has(k)) {
          reel.push(a.hop(0.45, 0.4));
          continue;
        }
        seen.add(k);
        if (k === 0) {
          reel.push({ dur: 0, start: () => a.root.position.copy(goal) }, a.pop(0.6));
          continue;
        }
        // từ đầu dải bên phải nhảy từng bước tới sát con trước, rồi nhún một cái
        const start = home(n - 1);
        const hops = Math.max(1, n - 1 - k) + 1;
        const close = goal.clone().add(V(-step * 0.16, 0, 0));
        reel.push({ dur: 0, start: () => a.root.position.copy(start).add(V(step * 0.16, 0, 0)) }, a.pop(0.45));
        for (let s = 1; s <= hops; s++) reel.push(a.hopTo(() => start.clone().lerp(close, s / hops), 0.5, 0.6));
        reel.push(a.hopTo(() => goal, 0.35, 0.2));
      }
    },
    recount: () => countOff(reel, actors, 1.8, 0.4),
    tick: (_t, dt) => actors.forEach((a) => a.tick(dt)),
  };
}

// ---------------------------------------------------------------- mâm xoay

function carousel(h: Hand): Show {
  const { script, area, reel, M, focus } = h;
  const group = new THREE.Group();
  const n = script.nodes.length;
  const R = Math.min(3.3, area.half * 0.86);
  const orbit = R * 0.68;
  const size = Math.min(1.9, orbit * (n <= 4 ? 0.86 : 0.74));
  const cz = area.z - 0.4;
  const disc = new THREE.Group();
  disc.position.set(area.cx, 0, cz);
  group.add(disc);
  const foot = new Parts().add(lathe([[0.0001, 0], [R * 0.5, 0], [R * 0.56, 0.05], [R * 0.52, 0.16], [0.0001, 0.17]], 56, false), C.walnut);
  foot.mesh(M.wood, disc);
  contact(disc, [[0.05, 0.08, R * 1.1, R * 1.06, 0.66]]);
  const plate = new THREE.Group();
  disc.add(plate);
  const y0 = 0.16;
  const top = y0 + 0.24;
  const p = new Parts().add(lathe([[0.0001, y0], [R - 0.12, y0], [R - 0.03, y0 + 0.04], [R, y0 + 0.12], [R - 0.03, y0 + 0.21], [R - 0.12, top], [R * 0.9, top]], 96, false), C.oakLight, {}, 0.1);
  p.add(lathe([[R * 0.91, top - 0.02], [R * 0.89, top + 0.004], [0.0001, top + 0.004]], 96, false), C.oak);
  // núm giữa mâm
  p.add(lathe([[0.42, top], [0.4, top + 0.05], [0.16, top + 0.12], [0.12, top + 0.3], [0.2, top + 0.42], [0.22, top + 0.52], [0.13, top + 0.64], [0.0001, top + 0.67]], 34, true, 3), C.oakLight);
  p.mesh(M.wood, plate);
  // mũi tên nổi giữa hai chỗ đứng: vòng đời đi theo một chiều
  const signs = new Parts();
  const angle = (i: number) => (i / n) * Math.PI * 2;
  const padR = size * 0.58;
  const arrow = slab(roundedPoly([[-0.34, -0.11], [0.02, -0.11], [0.02, -0.3], [0.42, 0], [0.02, 0.3], [0.02, 0.11], [-0.34, 0.11]], 0.06), 0.1, 0.035, 6).rotateX(-Math.PI / 2);
  for (let i = 0; i < n; i++) {
    const a = angle(i);
    signs.add(lathe([[padR, top], [padR - 0.02, top + 0.03], [padR - 0.08, top + 0.045], [0.0001, top + 0.045]], 44, false), felt(i), { p: [Math.sin(a) * orbit, 0, Math.cos(a) * orbit] });
    const mid = a + Math.PI / n;
    const k = Math.min(1, (orbit * Math.sin(Math.PI / n) - padR) / 0.42 + 0.35);
    if (k > 0.3) signs.add(arrow.clone().scale(k, 1, k).rotateY(mid), 0xc8623f, { p: [Math.sin(mid) * orbit, top + 0.03, Math.cos(mid) * orbit] });
  }
  signs.mesh(M.felt, plate);

  const actors = script.nodes.map((node, i) => {
    const seat = new THREE.Group();
    seat.position.set(Math.sin(angle(i)) * orbit, top + 0.045, Math.cos(angle(i)) * orbit);
    const a = actorFor(node.prop, size).hide();
    seat.add(a.root);
    plate.add(seat);
    return a;
  });
  let turn = 0;
  const setTurn = (v: number) => {
    turn = v;
    plate.rotation.y = v;
    // vật luôn quay mặt ra bé
    for (const a of actors) a.root.rotation.y = -v;
  };
  const front = V(area.cx, 1, cz + orbit);
  const rotateTo = (goal: number, seconds: number) => {
    let a = 0;
    reel.push({ dur: seconds, start: () => (a = turn), run: (u) => setTurn(mix(a, goal, ss(0, 1, u))) });
  };
  let shown = -1;
  let closed = false;
  return {
    group,
    box: boxOf(area.cx, Math.max(R, area.half * 0.72), top + size * 1.05, cz - R, cz + R),
    pitch: 0.44,
    beat(i, count) {
      const last = i === count - 1;
      const goal = last ? n - 1 : Math.min(n - 1, script.beats[i]!.items[0] ?? i);
      reel.push({ dur: 0, end: () => focus(front) });
      if (goal <= shown) {
        rotateTo(-angle(goal), 0.9);
        reel.push(actors[goal]!.hop(0.45, 0.4));
      }
      for (let k = shown + 1; k <= goal; k++) {
        if (k > 0) rotateTo(-angle(k), 1);
        reel.push(actors[k]!.pop(0.5));
      }
      shown = Math.max(shown, goal);
      if (last && !closed) {
        // khép vòng: xoay tiếp về chỗ bắt đầu
        closed = true;
        reel.push({ dur: 0.7 });
        rotateTo(-Math.PI * 2, 1.2);
        reel.push(actors[0]!.hop(0.45, 0.4));
      }
    },
    recount: () => {
      rotateTo(turn - Math.PI * 2, 2.4);
      reel.push({ dur: 0, end: () => setTurn(turn + Math.PI * 2) });
    },
    tick: (_t, dt) => actors.forEach((a) => a.tick(dt)),
  };
}
