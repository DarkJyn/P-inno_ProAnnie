/**
 * Bên nào cao hơn, dài hơn.
 *  cao  hai vật đứng hai bên cột sọc, thanh ngang hạ xuống chạm đầu vật cao hơn
 *  dài  hai vật nằm chung một mép trái, thanh dọc trượt tới đầu vật dài hơn
 * Cỡ vẽ theo SỐ LIỆU chứ không theo tranh: mèo ngồi vẽ cao cũng không thể cao hơn voi. Không viết số.
 */
import * as THREE from "three";
import { C, Parts, contact, mix, rbox, sph, ss } from "../kit";
import { makeProp } from "../props";
import { Actor } from "./actor";
import { boxOf, felt, plinth, type LineupHand, type Show } from "./common";
import { shrink } from "./sizes";
import { versus } from "./versus";

const STRIPES = [0xe8604a, 0xfff3df];
const ease = (u: number) => ss(0, 1, u);

export function createHeights(h: LineupHand): Show {
  return h.script.by === "length" ? lengths(h) : heights(h);
}

/** Thanh sọc hai màu, gốc ở đầu dưới (hoặc đầu trái). */
function striped(p: Parts, long: number, thick: number, deep: number, upright: boolean): void {
  const n = Math.max(4, Math.round(long / 0.42));
  const s = long / n;
  for (let i = 0; i < n; i++) {
    const at = (i + 0.5) * s;
    p.add(upright ? rbox(thick, s * 0.985, deep, 0.035, 3) : rbox(s * 0.985, thick, deep, 0.035, 3), STRIPES[i % 2]!, { p: upright ? [0, at, 0] : [at, thick / 2, 0] });
  }
}

const relativeTo = (h: LineupHand, sizes: readonly number[]) => (prop: string) => {
  const i = h.script.items.findIndex((it) => it.prop === prop);
  return i < 0 ? 1 : Math.max(0.5, Math.sqrt(sizes[i]! / Math.max(...sizes)));
};

function heights(h: LineupHand): Show {
  const { script, area, M } = h;
  const group = new THREE.Group();
  const base = 0.26;
  const room = Math.min(2.7, area.half - 0.45);
  let tall = shrink(script.items.map((i) => i.amount!), area.half > 4 ? 3.3 : 2.9, 0.6);
  const shape = script.items.map((it) => makeProp(it.prop).size);
  // vật bè ngang thì cả hai cùng nhỏ lại, giữ nguyên hơn kém
  const over = Math.max(1, ...tall.map((t, i) => (t * shape[i]!.x) / shape[i]!.y / room));
  tall = tall.map((t) => t / over);
  const actors = script.items.map((it, i) => Actor.prop(it.prop, { size: (tall[i]! * Math.max(shape[i]!.x, shape[i]!.y)) / shape[i]!.y, detail: tall[i]! > 2 ? 2 : 1 }));
  const radii = actors.map((a) => Math.max(0.66, a.size.x * 0.52));
  const gap = 0.36;
  actors.forEach((a, i) => {
    const x = area.cx + (i ? 1 : -1) * (radii[i]! + gap);
    const stand = new THREE.Group();
    const p = new Parts();
    plinth(p, radii[i]!, base, felt(i));
    p.mesh(M.wood, stand);
    contact(stand, [[0.04, 0.05, radii[i]! * 1.16, radii[i]! * 1.1, 0.6]]);
    stand.position.set(x, 0, area.z);
    a.at(x, base + 0.02, area.z).hide();
    a.root.name = `item-${i}`;
    group.add(stand, a.root);
  });
  const most = Math.max(...tall);
  const crown = base + 0.02 + most;
  const long = crown + 0.62;

  // cột đứng lùi sau một chút để thanh ngang gác qua đầu cả hai
  const post = new THREE.Group();
  const zPost = -0.1;
  const p = new Parts();
  striped(p, long, 0.26, 0.26, true);
  p.add(sph(0.2, 24, 18), 0xf0b23c, { p: [0, long + 0.1, 0] });
  p.mesh(M.paint, post);
  new Parts().add(rbox(0.6, 0.14, 0.9, 0.06, 4), C.oak, { p: [0, 0.07, 0] }).mesh(M.wood, post);
  contact(post, [[0, 0, 0.5, 0.6, 0.5]]);
  post.position.set(area.cx, 0, area.z + zPost);
  group.add(post);

  const bar = new THREE.Group();
  bar.name = "bar";
  const reachOf = (i: number) => gap + radii[i]! + Math.min(radii[i]!, 0.7);
  const [l, r] = [reachOf(0), reachOf(1)];
  new Parts().add(rbox(l + r, 0.1, 0.42, 0.045, 4), 0x3d86c0, { p: [(r - l) / 2, 0.05, 0] }).add(rbox(0.42, 0.26, 0.46, 0.06, 4), 0x2f6ea5, { p: [0, 0.13, 0] }).mesh(M.paint, bar);
  const rest = long - 0.2;
  bar.position.set(area.cx, rest, area.z + zPost);
  group.add(bar);

  const half = Math.max(...radii.map((x) => x * 2 + gap));
  const deep = Math.max(...radii, ...actors.map((a) => a.size.z / 2));
  return {
    group,
    box: boxOf(area.cx, half + 0.04, long + 0.34, area.z - deep - 0.06, area.z + deep + 0.06),
    pitch: 0.24,
    relative: relativeTo(h, tall),
    ...versus(h, actors, () => [{ dur: 1.1, run: (u) => (bar.position.y = mix(rest, crown, ease(u))) }]),
  };
}

function lengths(h: LineupHand): Show {
  const { script, area, M } = h;
  const group = new THREE.Group();
  const top = 0.2;
  const most = Math.min(5.2, area.half * 2 - 0.9);
  const probe = script.items.map((it) => makeProp(it.prop).size);
  const lying = probe.map((s) => s.y > s.x * 1.3);
  const across = probe.map((s, i) => (lying[i] ? s.x / s.y : s.y / s.x));
  // vật cao lêu nghêu khi phóng theo chiều dài thì cả hai cùng nhỏ lại
  let long = shrink(script.items.map((i) => i.amount!), most, 0.7);
  const over = Math.max(1, ...long.map((n, i) => (n * across[i]!) / (h.ctx.layout === "wide" ? 2.4 : 1.9)));
  long = long.map((n) => n / over);
  const x0 = area.cx - Math.max(...long) / 2 - 0.1;
  const actors = script.items.map((it, i) => {
    const p = makeProp(it.prop, { size: long[i]! * Math.max(1, lying[i] ? 1 : across[i]!), detail: long[i]! > 2.4 ? 2 : 1 });
    const holder = new THREE.Group();
    if (lying[i]) {
      p.group.rotation.z = -Math.PI / 2;
      p.group.position.set(0, p.size.x / 2, 0);
    } else p.group.position.x = p.size.x / 2;
    holder.add(p.group);
    return new Actor(holder, new THREE.Vector3(long[i]!, long[i]! * across[i]!, p.size.z));
  });
  // mỗi làn chỉ sâu vừa vật của nó, vật ngắn hơn nằm phía trước
  const lanes = actors.map((a) => Math.max(0.95, a.size.z + 0.2));
  const back = long[0]! >= long[1]! ? 0 : 1;
  const lane = (lanes[0]! + lanes[1]!) / 2;
  const zOf = (i: number) => area.z + (i === back ? -lane + lanes[i]! / 2 : lane - lanes[i]! / 2);
  const wide = Math.max(...long) + 0.8;
  const cx = x0 + wide / 2 - 0.35;

  const board = new THREE.Group();
  board.position.set(0, 0, area.z);
  new Parts()
    .add(rbox(wide, top - 0.05, lane * 2 + 0.7, 0.07, 4), C.oak, { p: [cx, (top - 0.05) / 2, 0.2] }, 0.1)
    .add(rbox(0.2, 0.6, lane * 2, 0.08, 4), C.oakLight, { p: [x0 - 0.12, 0.42, 0] }, 0.1)
    .mesh(M.wood, board);
  const cloth = new Parts();
  for (const i of [0, 1]) cloth.add(rbox(wide - 0.45, 0.05, lanes[i]! - 0.08, 0.024, 3), felt(i), { p: [cx + 0.14, top - 0.025, zOf(i) - area.z] });
  cloth.mesh(M.felt, board, false);
  const tape = new Parts();
  striped(tape, Math.max(...long), 0.08, 0.26, false);
  const strip = new THREE.Group();
  tape.mesh(M.paint, strip);
  strip.position.set(x0, top - 0.05, lane + 0.24);
  board.add(strip);
  contact(board, [[cx, 0.2, wide * 0.55, lane * 1.35, 0.6]]);
  group.add(board);

  actors.forEach((a, i) => {
    a.at(x0, top, zOf(i)).hide();
    a.root.name = `item-${i}`;
    group.add(a.root);
  });
  const bar = new THREE.Group();
  bar.name = "bar";
  const high = Math.min(1.1, Math.max(...actors.map((a) => a.size.y)));
  new Parts().add(rbox(0.09, high, 0.12, 0.04, 4), 0x3d86c0, { p: [0.05, top + high / 2, zOf(back) - area.z] }).add(rbox(0.09, 0.09, lane * 2 + 0.5, 0.04, 4), 0x3d86c0, { p: [0.05, top + 0.05, 0.22] }).mesh(M.paint, bar);
  bar.position.set(x0, 0, area.z);
  bar.visible = false;
  group.add(bar);

  const end = x0 + Math.max(...long);
  const tallest = Math.max(...actors.map((a) => a.size.y));
  return {
    group,
    box: new THREE.Box3(new THREE.Vector3(cx - wide / 2 - 0.05, 0, area.z - lane - 0.2), new THREE.Vector3(cx + wide / 2 + 0.05, top + tallest + 0.1, area.z + lane + 0.6)),
    pitch: h.ctx.layout === "wide" ? 0.44 : 0.52,
    relative: relativeTo(h, long),
    ...versus(h, actors, () => [
      {
        dur: 1.2,
        start: () => (bar.visible = true),
        run: (u) => (bar.position.x = mix(x0 + Math.min(...long), end, ease(u))),
      },
    ]),
  };
}
