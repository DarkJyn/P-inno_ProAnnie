/** Bên nào nhanh hơn: hai làn song song. Cùng xuất phát, con nhanh chạm vạch đích, con chậm vẫn vui vẻ dừng ở giữa đường. */
import * as THREE from "three";
import { C, Parts, clamp, contact, mix, rbox } from "../kit";
import { Actor } from "./actor";
import { boxOf, felt, type LineupHand, type Show } from "./common";
import { naturalSizes } from "./sizes";
import { glides, versus } from "./versus";

const TOP = 0.2;
/** Mô hình nặn nhìn về bên trái: lật lại cho xuôi chiều chạy. */
const FACES_LEFT = new Set(["chicken", "duck", "bird", "snail", "turtle", "car", "bus", "horse", "elephant"]);
/** Con vật nặn nhìn thẳng: xoay chéo về phía đích. */
const FACES_FRONT = new Set(["cat", "dog", "cow", "rabbit", "pig", "monkey", "tiger", "mouse", "fox", "frog", "chick", "bee", "ant"]);

/** Con chậm đi được bao nhiêu phần đường khi con nhanh tới đích: nén theo cấp mười, luôn thấy rõ ai trước. */
export const reach = (slow: number, fast: number): number => clamp(1 - 0.42 * Math.log10(fast / slow), 0.25, 0.82);

export function createRace(h: LineupHand): Show {
  const { script, area, M } = h;
  const { items } = script;
  const group = new THREE.Group();
  const speeds = items.map((i) => i.amount!) as [number, number];
  const fast = speeds[0] > speeds[1] ? 0 : 1;
  const sizes = naturalSizes(items.map((i) => i.prop), Math.min(2.1, area.half * 0.48));
  const actors = items.map((it, i) => Actor.prop(it.prop, { size: sizes[i]!, detail: 1 }));
  actors.forEach((a, i) => {
    const model = a.body.children[0]!;
    const { prop } = items[i]!;
    if (FACES_LEFT.has(prop)) model.scale.x *= -1;
    else if (FACES_FRONT.has(prop)) model.rotation.y += 0.55;
  });
  const wide = Math.max(...actors.map((a) => a.size.x));
  const lane = Math.max(1.35, ...actors.map((a) => a.size.z + 0.3));
  // con to ở làn sau để không che con bé
  const back = sizes[0]! >= sizes[1]! ? 0 : 1;
  const zOf = (i: number) => area.z + (i === back ? -lane / 2 : lane / 2);
  const x0 = area.cx - area.half + wide / 2 + 0.15;
  const x1 = area.cx + area.half - wide / 2 - 0.15;

  const track = new THREE.Group();
  track.position.set(area.cx, 0, area.z);
  new Parts().add(rbox(area.half * 2, TOP - 0.05, lane * 2 + 0.3, 0.07, 4), C.oak, { p: [0, (TOP - 0.05) / 2, 0] }, 0.1).mesh(M.wood, track);
  const cloth = new Parts();
  for (const i of [0, 1]) cloth.add(rbox(area.half * 2 - 0.2, 0.06, lane - 0.08, 0.026, 3), felt(i), { p: [0, TOP - 0.03, zOf(i) - area.z] });
  cloth.mesh(M.felt, track, false);
  contact(track, [[0, 0.05, area.half * 1.1, lane * 1.35, 0.6]]);
  group.add(track);

  // vạch đích kẻ ô, hai đầu có cọc cờ
  const finish = new THREE.Group();
  finish.name = "finish";
  finish.position.set(x1, 0, area.z);
  const checks = new Parts();
  const rows = 10;
  const cell = (lane * 2) / rows;
  for (let r = 0; r < rows; r++) for (const c of [0, 1]) checks.add(rbox(cell * 0.98, 0.03, cell * 0.98, 0.01, 1), (r + c) % 2 ? 0x34374a : 0xfff3df, { p: [(c - 0.5) * cell, TOP + 0.012, (r + 0.5) * cell - lane] });
  const pole = Math.max(1.7, Math.max(...actors.map((a) => a.size.y)) + 0.65);
  const zp = -lane - 0.02;
  checks.add(rbox(0.1, pole, 0.1, 0.045, 4), 0xfff3df, { p: [0, TOP + pole / 2 - 0.05, zp] });
  checks.add(rbox(0.72, 0.44, 0.07, 0.03, 3), 0xf0b23c, { p: [-0.36, TOP + pole - 0.3, zp] });
  checks.mesh(M.paint, finish);
  group.add(finish);

  actors.forEach((a, i) => {
    a.at(x0, TOP + 0.01, zOf(i)).hide();
    a.root.name = `item-${i}`;
    group.add(a.root);
  });
  const goal = (i: number) => (i === fast ? x1 : mix(x0, x1, reach(speeds[1 - fast]!, speeds[fast]!)));
  const high = Math.max(TOP + pole, TOP + Math.max(...actors.map((a) => a.size.y)));
  return {
    group,
    box: boxOf(area.cx, area.half + 0.04, high + 0.06, area.z - lane - 0.2, area.z + lane + 0.2),
    pitch: h.ctx.layout === "wide" ? 0.4 : 0.5,
    relative: (prop) => {
      const i = items.findIndex((it) => it.prop === prop);
      return i < 0 ? 1 : Math.max(0.5, Math.sqrt(sizes[i]! / Math.max(...sizes)));
    },
    ...versus(h, actors, () => [
      { dur: 0.35, run: (u) => actors.forEach((a) => (a.root.position.x = x0 - 0.12 * Math.sin(u * Math.PI))) },
      {
        dur: 2.3,
        run: (u) =>
          actors.forEach((a, i) => {
            const hops = glides(items[i]!.prop) ? 0 : i === fast ? 6 : 3;
            a.root.position.x = mix(x0, goal(i), u * (2 - u) * 0.4 + u * 0.6);
            a.root.position.y = TOP + 0.01 + (hops && u < 1 ? 0.24 * Math.abs(Math.sin(u * Math.PI * hops)) : 0);
          }),
        end: () => actors.forEach((a) => a.thud(0.5)),
      },
    ]),
  };
}
