/** Bên nào nặng hơn: bập bênh gỗ. Hai chốt giữ ván thăng bằng cho tới nhịp cuối, rút chốt thì ván nghiêng về bên nặng. */
import * as THREE from "three";
import { C, Parts, contact, rbox, ss, sph } from "../kit";
import { Actor } from "./actor";
import { boxOf, felt, type LineupHand, type Show } from "./common";
import { naturalSizes } from "./sizes";
import { versus } from "./versus";

const MAX_TILT = (14 * Math.PI) / 180;
const THICK = 0.2;

export function createSeesaw(h: LineupHand): Show {
  const { script, area, M } = h;
  const { items } = script;
  const group = new THREE.Group();
  const [a, b] = items.map((i) => i.amount!) as [number, number];
  const arm = Math.min(3.5, area.half - 0.25);
  const seat = arm * 0.56;
  // hai con không chạm nhau ở giữa, không thò khỏi đầu ván
  const sizes = naturalSizes(items.map((i) => i.prop), Math.min(2.7, (arm - seat) * 2.05));
  const tilt = MAX_TILT * Math.min(1, 0.6 + 0.4 * Math.log10(Math.max(a, b) / Math.min(a, b)));
  const sign = a > b ? 1 : -1;
  const lift = Math.sin(MAX_TILT) * arm;
  const height = lift + 0.24;
  const deep = 1.35;

  // giá đỡ: hai má tam giác bo tròn kẹp trục
  const stand = new THREE.Group();
  const cheek = new THREE.Shape();
  cheek.moveTo(-0.62, 0.02);
  cheek.lineTo(0.62, 0.02);
  cheek.quadraticCurveTo(0.7, 0.04, 0.64, 0.14);
  cheek.lineTo(0.2, height + 0.08);
  cheek.quadraticCurveTo(0, height + 0.26, -0.2, height + 0.08);
  cheek.lineTo(-0.64, 0.14);
  cheek.quadraticCurveTo(-0.7, 0.04, -0.62, 0.02);
  const side = new THREE.ExtrudeGeometry(cheek, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 14 });
  const p = new Parts();
  for (const z of [deep / 2 + 0.05, -deep / 2 - 0.19]) p.add(side, C.oak, { p: [0, 0, z] }, 0.1);
  p.mesh(M.wood, stand);
  new Parts().add(sph(0.13, 22, 16), 0xf0b23c, { p: [0, height, deep / 2 + 0.24], s: [1, 1, 0.55] }).mesh(M.paint, stand);
  contact(stand, [[0, 0, arm * 0.92, deep * 0.85, 0.5], [0, 0, 0.95, deep * 0.8, 0.5]]);
  stand.position.set(area.cx, 0, area.z);
  group.add(stand);

  const beam = new THREE.Group();
  beam.name = "beam";
  beam.position.set(area.cx, height, area.z);
  new Parts().add(rbox(arm * 2, THICK, deep, 0.08, 5), C.oakLight, {}, 0.1).mesh(M.wood, beam);
  const pads = new Parts();
  [-1, 1].forEach((s, i) => pads.add(rbox((arm - seat) * 1.9, 0.05, deep * 0.86, 0.024, 3), felt(i), { p: [s * seat, THICK / 2 + 0.012, 0] }));
  pads.mesh(M.felt, beam, false);
  group.add(beam);

  const actors = items.map((it, i) => {
    const actor = Actor.prop(it.prop, { size: sizes[i]!, detail: sizes[i]! > 2 ? 2 : 1 }).at((i ? 1 : -1) * seat, THICK / 2 + 0.04, 0).hide();
    actor.root.name = `item-${i}`;
    beam.add(actor.root);
    return actor;
  });

  const pegs = [-1, 1].map((s) => {
    const peg = new THREE.Group();
    const tall = height - THICK / 2;
    new Parts().add(rbox(0.3, tall, 0.5, 0.07, 4), 0x3d86c0, { p: [0, tall / 2, 0] }, 0.08).mesh(M.paint, peg);
    peg.position.set(area.cx + s * (arm - 0.3), 0, area.z);
    group.add(peg);
    return peg;
  });

  const top = height + lift + THICK + Math.max(...actors.map((x) => x.size.y)) + 0.1;
  const half = Math.max(arm + 0.12, seat + Math.max(...actors.map((x) => x.size.x)) / 2 + Math.sin(MAX_TILT) * Math.max(...actors.map((x) => x.size.y)) + 0.1);
  const thick = Math.max(deep / 2 + 0.34, ...actors.map((x) => x.size.z / 2));
  return {
    group,
    box: boxOf(area.cx, half, top, area.z - thick, area.z + thick),
    pitch: 0.24,
    relative: (prop) => {
      const i = items.findIndex((it) => it.prop === prop);
      return i < 0 ? 1 : Math.max(0.5, Math.sqrt(sizes[i]! / Math.max(...sizes)));
    },
    ...versus(h, actors, () => [
      {
        dur: 0.4,
        run: (u) => {
          for (const peg of pegs) {
            peg.scale.y = Math.max(0.01, 1 - ss(0, 1, u));
            peg.visible = u < 1;
          }
        },
      },
      {
        dur: 1.5,
        run: (u) => {
          // rơi nhanh dần, chạm cữ rồi nảy ngược hai cái nhỏ; không bao giờ quá cữ
          const k = u < 0.45 ? (u / 0.45) ** 2 : 1 - 0.13 * Math.abs(Math.sin(((u - 0.45) / 0.55) * Math.PI * 2)) * (1 - u);
          beam.rotation.z = u >= 1 ? sign * tilt : sign * tilt * k;
        },
        end: () => actors.forEach((x) => x.thud(0.5)),
      },
    ]),
  };
}
