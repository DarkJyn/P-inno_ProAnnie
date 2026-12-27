/**
 * Các vật đứng cạnh nhau.
 *  so sánh  mỗi vật một bục, to nhỏ theo cỡ ngoài đời (kiến bé tí cạnh voi)
 *  hơn kém  có số liệu thì diễn bằng bập bênh, đường đua hay cột vạch (seesaw, race, heights)
 *  đo       các vật nằm thẳng mép với một thanh chặn, bên dưới xếp từng khối đo
 */
import * as THREE from "three";
import { C, Parts, V, contact, rbox, sph, ss } from "../kit";
import { makeProp } from "../props";
import { Actor, countOff } from "./actor";
import { boxOf, felt, plinth, range, tone, type LineupHand, type Show } from "./common";
import { createHeights } from "./heights";
import { createRace } from "./race";
import { createSeesaw } from "./seesaw";
import { naturalSizes } from "./sizes";

const VERSUS = { weight: createSeesaw, speed: createRace, height: createHeights, length: createHeights };

export function createLineup(h: LineupHand): Show {
  const { by, items } = h.script;
  if (by && items.length === 2 && items.every((i) => i.amount)) return VERSUS[by](h);
  return items.some((i) => i.units > 0) ? measure(h) : compare(h);
}

function compare(h: LineupHand): Show {
  const { script, area, reel, M, focus } = h;
  const group = new THREE.Group();
  const { items } = script;
  const n = items.length;
  const biggest = Math.min(3.5, ((area.half * 2) / n) * 0.86);
  const sizes = naturalSizes(items.map((i) => i.prop), biggest);
  const base = 0.3;
  const radii = sizes.map((s) => Math.max(0.78, s * 0.56));
  const gap = 0.55;
  const full = radii.reduce((a, r) => a + r * 2, 0) + gap * (n - 1);
  let x = area.cx - full / 2;
  const actors = items.map((it, i) => {
    const r = radii[i]!;
    const at = V(x + r, 0, area.z);
    x += r * 2 + gap;
    const stand = new THREE.Group();
    const p = new Parts();
    plinth(p, r, base, felt(i));
    p.mesh(M.wood, stand);
    contact(stand, [[0.04, 0.05, r * 1.16, r * 1.1, 0.64]]);
    stand.position.copy(at);
    group.add(stand);
    const a = Actor.prop(it.prop, { size: sizes[i]!, detail: sizes[i]! > 2.4 ? 2 : 1 }).at(at.x, base + 0.02, at.z).hide();
    group.add(a.root);
    return a;
  });
  const seen = new Set<number>();
  const look = (i: number) => reel.push({ dur: 0, end: () => focus(actors[i]!.root.position.clone().setY(base + sizes[i]! * 0.6)) });
  return {
    group,
    box: boxOf(area.cx, Math.max(full / 2, area.half * 0.72), base + Math.max(...actors.map((a) => a.size.y)) + 0.1, area.z - Math.max(...radii), area.z + Math.max(...radii)),
    pitch: 0.28,
    // nhẹ tay hơn trên sân khấu: con bé vẫn phải đủ to để chạm
    relative: (prop) => {
      const i = items.findIndex((it) => it.prop === prop);
      return i < 0 ? 1 : Math.max(0.5, Math.sqrt(sizes[i]! / Math.max(...sizes)));
    },
    beat(i, count) {
      const want = i === count - 1 ? range(n) : script.beats[i]!.items;
      const fresh = want.filter((k) => !seen.has(k));
      for (const k of fresh) {
        seen.add(k);
        look(k);
        reel.push(actors[k]!.drop(0.62, 3), { dur: 0.35 });
      }
      if (!fresh.length) for (const k of want) reel.push(actors[k]!.hop(0.45, 0.4), { dur: 0.2 });
    },
    recount: () => countOff(reel, actors, 1.6, 0.4),
    tick: (_t, dt) => actors.forEach((a) => a.tick(dt)),
  };
}

// ---------------------------------------------------------------- đo bằng khối

/** Đồ dài hay được đem đo mà bản giấy không nằm xuống được: nặn nằm sẵn, đầu trái ở x = 0. */
const LONG: Record<string, (p: Parts, length: number) => void> = {
  toothbrush(p, length) {
    const head = Math.min(1.5, length * 0.27);
    const neck = length - head;
    const path = new THREE.CatmullRomCurve3([V(0.16, 0.2, 0), V(neck * 0.45, 0.24, 0), V(neck * 0.8, 0.17, 0), V(neck, 0.18, 0)]);
    const grip = new THREE.TubeGeometry(path, 48, 0.16, 16);
    // cán phình ở chỗ cầm, thon ở cổ
    const q = grip.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < q.count; i++) {
      const u = q.getX(i) / neck;
      const c = path.getPoint(Math.min(1, Math.max(0, u)));
      const k = 1 - 0.42 * ss(0.62, 0.9, u);
      q.setXYZ(i, q.getX(i), c.y + (q.getY(i) - c.y) * k, (q.getZ(i) - c.z) * k * 1.25);
    }
    grip.computeVertexNormals();
    p.add(grip, (v) => new THREE.Color(v.x > neck * 0.14 && v.x < neck * 0.5 && v.y > 0.27 ? 0xfff3df : 0x3d86c0));
    p.add(sph(0.16, 18, 14), 0x3d86c0, { p: [0.16, 0.2, 0], s: [1, 1, 1.25] });
    p.add(rbox(head, 0.16, 0.4, 0.075, 5), 0x3d86c0, { p: [length - head / 2, 0.18, 0] });
    const tufts = 5;
    for (let i = 0; i < tufts; i++) {
      p.add(rbox((head - 0.2) / tufts - 0.03, 0.34, 0.3, 0.05, 3), i % 2 ? 0x8fd0d8 : 0xfff8ea, { p: [length - head + 0.1 + ((i + 0.5) * (head - 0.2)) / tufts, 0.41, 0] });
    }
  },
  ruler(p, length) {
    p.add(rbox(length, 0.12, 0.62, 0.045, 4), 0xf0b94a, { p: [length / 2, 0.07, 0] });
    const marks = Math.max(8, Math.round(length * 4));
    for (let i = 1; i < marks; i++) p.add(rbox(0.03, 0.02, i % 4 ? 0.14 : 0.26, 0.008, 1), 0x5a3a20, { p: [(i / marks) * length, 0.133, -0.29 + (i % 4 ? 0.07 : 0.13)] });
  },
};

function measure(h: LineupHand): Show {
  const { script, area, reel, M, focus } = h;
  const group = new THREE.Group();
  const { items } = script;
  const n = items.length;
  const longest = Math.max(...items.map((i) => i.units));
  const cell = Math.min(1.1, (area.half * 2 - 0.7) / longest);
  const thick = Math.min(0.5, cell * 0.62);
  const lane = 1.8;
  const x0 = area.cx - (longest * cell) / 2 + 0.2;
  const zOf = (i: number) => area.z + (i - (n - 1) / 2) * lane;
  const depth = n * lane;

  // tấm lót và thanh chặn: mọi vật bắt đầu từ cùng một mép
  const board = new THREE.Group();
  const bw = longest * cell + 0.95;
  new Parts()
    .add(rbox(bw, 0.16, depth + 0.3, 0.07, 4), C.oak, { p: [bw / 2 - 0.55, 0.08, 0] })
    .add(rbox(0.26, 0.62, depth + 0.1, 0.09, 4), C.oakLight, { p: [-0.17, 0.42, 0] }, 0.1)
    .mesh(M.wood, board);
  const lanes = new Parts();
  for (let i = 0; i < n; i++) lanes.add(rbox(longest * cell + 0.16, 0.05, lane - 0.16, 0.024, 3), felt(i), { p: [(longest * cell) / 2 + 0.06, 0.165, zOf(i) - area.z] });
  lanes.mesh(M.felt, board, false);
  contact(board, [[bw / 2 - 0.5, 0.06, bw * 0.55, depth * 0.62, 0.6]]);
  board.position.set(x0, 0, area.z);
  group.add(board);

  const floor = 0.195;
  const objects = items.map((it, i) => {
    const length = it.units * cell;
    const own = LONG[it.prop];
    if (own) {
      const holder = new THREE.Group();
      const p = new Parts();
      own(p, length);
      p.mesh(M.paint, holder);
      const a = new Actor(holder, V(length, 0.5, 0.6)).at(x0, floor, zOf(i) - lane * 0.22).hide();
      group.add(a.root);
      return a;
    }
    const probe = makeProp(it.prop);
    // vật dài mà dựng đứng thì đặt nằm xuống, đầu nhọn về bên phải; vật ngang sẵn thì để nguyên
    const lay = probe.size.y > probe.size.x * 1.3;
    const long = Math.max(probe.size.x, probe.size.y);
    const across = Math.min(lay ? probe.size.x : probe.size.y, 99) / long;
    const p = makeProp(it.prop, { size: length, detail: 1 });
    const holder = new THREE.Group();
    // bề dày không phồng theo chiều dài: giữ vật gọn trong làn
    const slim = Math.min(1, 0.62 / (across * length));
    p.group.scale.set(lay ? slim : 1, lay ? 1 : slim, lay ? slim : Math.min(1, 0.7 / Math.max(0.01, p.size.z)));
    if (lay) {
      p.group.rotation.z = -Math.PI / 2;
      p.group.position.set(0, (p.size.x * slim) / 2, 0);
    } else p.group.position.set(p.size.x / 2, 0, 0);
    holder.add(p.group);
    const a = new Actor(holder, V(length, 0.6, 0.6)).at(x0, floor, zOf(i) - lane * 0.22).hide();
    group.add(a.root);
    return a;
  });

  // khối đo: mỗi hàng một InstancedMesh, xen hai sắc độ để đếm từng ô
  const cubeGeo = new Parts().add(rbox(cell * 0.94, thick, thick, 0.055, 4), 0xffffff, {}, 0.08).geometry();
  const matrix = new THREE.Matrix4();
  const cubes = items.map((it, i) => {
    const m = new THREE.InstancedMesh(cubeGeo, M.paint, Math.max(1, it.units));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    const main = new THREE.Color(tone(i));
    const pale = main.clone().lerp(new THREE.Color(0xfff1d6), 0.62);
    for (let k = 0; k < it.units; k++) m.setColorAt(k, k % 2 ? pale : main);
    m.count = 0;
    group.add(m);
    return m;
  });
  const setCube = (row: number, k: number, lift: number, scale: number) => {
    matrix.makeScale(scale, scale, scale).setPosition(x0 + (k + 0.5) * cell, floor + thick / 2 + lift, zOf(row) + lane * 0.27);
    cubes[row]!.setMatrixAt(k, matrix);
    cubes[row]!.instanceMatrix.needsUpdate = true;
  };
  const lay = (row: number, seconds: number) => {
    const units = items[row]!.units;
    const dur = Math.min(0.42, seconds / units);
    for (let k = 0; k < units; k++) {
      reel.push({
        dur,
        start: () => {
          setCube(row, k, 1.4, 0.01);
          cubes[row]!.count = k + 1;
        },
        run: (u) => {
          const fall = Math.min(1, u / 0.7);
          const settle = u > 0.7 ? 0.07 * Math.sin(((u - 0.7) / 0.3) * Math.PI) : 0;
          setCube(row, k, 1.4 * (1 - fall * fall) + settle, ss(0, 0.35, u) || 0.01);
        },
      });
    }
  };
  const recountRow = (row: number, seconds: number) => {
    const units = items[row]!.units;
    const dur = Math.min(0.3, seconds / units);
    for (let k = 0; k < units; k++) reel.push({ dur, run: (u) => setCube(row, k, 0.3 * 4 * u * (1 - u), 1) });
  };

  const seen = new Set<number>();
  return {
    group,
    relative: (prop) => 0.45 + (0.55 * (items.find((it) => it.prop === prop)?.units ?? longest)) / longest,
    box: new THREE.Box3(V(x0 - 0.6, 0, area.z - depth / 2 - 0.15), V(x0 + bw - 0.55, 1.2, area.z + depth / 2 + 0.15)),
    pitch: h.ctx.layout === "wide" ? 0.62 : 0.66,
    beat(i, count) {
      const want = i === count - 1 ? range(n) : script.beats[i]!.items;
      const fresh = want.filter((k) => !seen.has(k));
      for (const k of fresh) {
        seen.add(k);
        reel.push({ dur: 0, end: () => focus(V(area.cx, 0.6, zOf(k))) }, objects[k]!.drop(0.45, 1.8));
        lay(k, 2.6 / fresh.length);
      }
      if (!fresh.length) want.forEach((k) => recountRow(k, 2.6 / want.length));
    },
    recount: () => range(n).forEach((k) => recountRow(k, 3.6 / n)),
    tick: (_t, dt) => objects.forEach((a) => a.tick(dt)),
  };
}
