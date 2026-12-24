/** Không có hình đáng tin để dựng: Annie lại gần, kể bằng cử chỉ trong một góc bàn ấm cúng, mèo bông ngồi nghe. */
import * as THREE from "three";
import { BOOKS_TOP, bookStack, makeMaterials, pencilPot, plushCat } from "../homeProps";
import { C, Parts, V, contact, craft, disposeTree, lathe, sph, ss } from "../kit";
import { makeProp } from "../props";
import type { DeskSetFactory } from "../set";
import type { StageShot } from "./director";

/** Đèn ngủ nhỏ hình nấm: chao kem sáng ấm. */
function nightLamp(): THREE.Group {
  const g = new THREE.Group();
  new Parts()
    .add(lathe([[0.0001, 0], [0.5, 0], [0.55, 0.05], [0.54, 0.12], [0.3, 0.2], [0.2, 0.4], [0.17, 0.8], [0.2, 1.1]], 44, true, 3), C.oakLight)
    .mesh(craft({ rough: 0.55, grain: 0.14, freq: 5, rim: 0.28 }), g);
  const shade = new Parts()
    .add(lathe([[0.3, 1.06], [0.84, 1.0], [0.93, 1.05], [0.93, 1.16], [0.8, 1.46], [0.5, 1.72], [0.2, 1.82], [0.0001, 1.84]], 60, true, 4), 0xf6b765)
    .mesh(craft({ rough: 0.6, grain: 0.03, bump: 0, rim: 0.5, rimColor: 0xffd28a, emissive: 0xffa84a, emissiveIntensity: 0.2 }), g);
  shade.receiveShadow = false;
  g.add(new THREE.Mesh(sph(0.07, 14, 10), craft({ color: C.brass, vc: false, metal: 0.8, rough: 0.3, grain: 0, bump: 0 })));
  g.children[2]!.position.set(0, 1.88, 0);
  contact(g, [[0.03, 0.04, 0.78, 0.74, 0.66]]);
  return g;
}

export const createTalk: DeskSetFactory<StageShot> = (shot, ctx) => {
  const group = new THREE.Group();
  const M = makeMaterials();
  const wide = ctx.layout === "wide";
  const slim = ctx.layout === "slim";
  const books = bookStack(M);
  books.position.set(0, 0, -0.55);
  const cat = plushCat(M);
  const pens = pencilPot(M);
  const lamp = nightLamp();
  const pot = makeProp("plant", { size: 2 });
  const plant = new THREE.Group();
  plant.add(pot.group);
  contact(plant, [[0.03, 0.03, 0.7, 0.62, 0.6]]);
  const seat = (o: THREE.Object3D, x: number, z: number, turn: number, s: number) => {
    o.position.set(x, 0, z);
    o.rotation.y = turn;
    o.scale.setScalar(s);
    group.add(o);
  };
  group.add(books);
  if (wide) {
    seat(cat.group, 3, 0.75, -0.55, 1.4);
    seat(lamp, 4.9, -1.5, 0, 1.35);
    seat(pens, -4.6, -1.7, 0, 1.05);
    seat(plant, -3.3, 0.2, 0.2, 1);
  } else {
    seat(cat.group, slim ? 1.75 : 2.3, 2.1, -0.4, slim ? 1.2 : 1.4);
    seat(lamp, slim ? 2.7 : 3.3, -1.4, 0, slim ? 1 : 1.25);
    seat(pens, slim ? -2.7 : -3.3, -1.7, 0, slim ? 0.85 : 1.05);
    seat(plant, slim ? -1.9 : -2.4, 1.9, 0.2, slim ? 0.85 : 1);
  }
  const half = wide ? 5.4 : slim ? 3.3 : 4.2;
  return {
    group,
    staging: {
      annie: { at: V(0, BOOKS_TOP, -0.5), yaw: 0, scale: wide ? 1.3 : 1.4 },
      frame: new THREE.Box3(V(-half, 0, -1.4), V(half, 2.4, wide ? 1.7 : 3)),
      pitch: wide ? 0.24 : 0.36,
    },
    touchables: () => [{ id: "cat", label: "Mèo bông", object: cat.group, tap: null }],
    update: (next) => next.type === "stage" && next.id === shot.id && next.script === null,
    tick(t) {
      if (ctx.still) return;
      // mèo nghe chuyện: nghiêng đầu rồi gật, nghỉ một lúc
      const u = t % 5.2;
      cat.head.rotation.z = 0.15 * ss(0.2, 0.7, u) * ss(2.6, 2.1, u);
      cat.head.rotation.x = 0.1 * Math.sin(u * 7) * ss(3, 3.2, u) * ss(4.1, 3.8, u);
    },
    dispose() {
      disposeTree(group);
      for (const m of Object.values(M)) m.dispose();
    },
  };
};
