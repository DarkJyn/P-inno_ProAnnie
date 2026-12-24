/**
 * Màn chính: sáu món đồ là sáu lời mời, Annie đứng trên chồng sách ở giữa, nhà của Annie phía sau.
 * Mỗi lúc chỉ một món động đậy. Cảnh "aside" (đồng ý của ba mẹ, /howto) cũng dựng từ bộ đồ này.
 */
import * as THREE from "three";
import { annieHouse } from "./controls";
import {
  BOOKS_TOP,
  bookStack,
  catItem,
  houseItem,
  makeMaterials,
  pencilPot,
  plantItem,
  rainItem,
  starItem,
  sumItem,
  type DeskItem,
  type Materials,
} from "./homeProps";
import { V, contact, disposeTree, ss } from "./kit";
import type { DeskLayout, DeskSet, DeskSetFactory, DeskStaging, DeskTouchable } from "./set";
import type { DeskShot, MenuKey } from "./types";

const ITEMS: Record<MenuKey, { label: string; make: (m: Materials, layout: DeskLayout) => DeskItem }> = {
  "draw-cat": { label: "Vẽ con mèo", make: catItem },
  "draw-house": { label: "Vẽ ngôi nhà", make: (m, layout) => houseItem(m, layout === "wide" ? -1 : 1) },
  "fold-star": { label: "Gấp ngôi sao giấy", make: starItem },
  "ask-rain": { label: "Vì sao trời mưa?", make: rainItem },
  "ask-sum": { label: "Ba cộng hai bằng mấy?", make: sumItem },
  "ask-plant": { label: "Cây lớn lên thế nào?", make: plantItem },
};

/** [x, z, góc quay, cỡ] */
type Spot = [number, number, number, number];
interface Plan {
  spots: Record<MenuKey, Spot>;
  house: Spot;
  annie: { z: number; scale: number };
  frame: [THREE.Vector3, THREE.Vector3];
  pitch: number;
}

const PLANS: Record<DeskLayout, Plan> = {
  wide: {
    spots: {
      "draw-house": [-6.55, -2.3, 0.18, 1.14],
      "draw-cat": [-3.25, 3.0, 0.14, 1.06],
      "fold-star": [-6.75, 3.7, 0.2, 0.96],
      "ask-rain": [3.35, -0.9, 0, 1.06],
      "ask-plant": [6.75, -0.6, -0.06, 1.08],
      "ask-sum": [5.1, 3.95, -0.12, 1.08],
    },
    house: [-2.85, -4.3, 0.22, 1.8],
    annie: { z: -0.6, scale: 1.2 },
    frame: [V(-7.9, 0, -1), V(7.9, 1.6, 4.6)],
    pitch: 0.36,
  },
  tall: {
    spots: {
      "draw-house": [-2.95, 1.6, 0.16, 1.14],
      "ask-rain": [3.0, 1.5, 0, 1.12],
      "draw-cat": [-2.85, 6.4, 0.12, 1.14],
      "ask-plant": [2.95, 6.5, -0.08, 1.08],
      "fold-star": [-2.9, 11.3, 0.12, 1.12],
      "ask-sum": [2.75, 11.2, -0.08, 1.04],
    },
    house: [-3.4, -4.6, 0.25, 1.9],
    annie: { z: -1.6, scale: 1.36 },
    frame: [V(-4.75, 0, -1), V(4.75, 0.2, 14.4)],
    pitch: 0.6,
  },
  slim: {
    spots: {
      "draw-house": [-2.35, 1.7, 0.14, 1.08],
      "ask-rain": [2.45, 1.6, 0, 1.12],
      "draw-cat": [-2.3, 6.9, 0.1, 1.08],
      "ask-plant": [2.35, 7.0, -0.06, 0.98],
      "fold-star": [-2.35, 12.1, 0.1, 1.06],
      "ask-sum": [2.2, 12.0, -0.06, 0.92],
    },
    house: [-2.5, -4.6, 0.25, 1.6],
    annie: { z: -1.6, scale: 1.2 },
    frame: [V(-3.95, 0, -1), V(3.95, 0.2, 15.6)],
    pitch: 0.62,
  },
};

const put = (o: THREE.Object3D, [x, z, turn, s]: Spot) => {
  o.position.set(x, 0, z);
  o.rotation.y = turn;
  o.scale.setScalar(s);
};

/** Mỗi món được gọi chừng này giây, rồi nghỉ một nhịp. */
const CALL = 2.4;
const REST = 0.5;

export const createSet: DeskSetFactory<Extract<DeskShot, { type: "home" }>> = (shot, ctx): DeskSet => {
  const M = makeMaterials();
  const group = new THREE.Group();
  const plan = PLANS[ctx.layout];
  const books = bookStack(M);
  books.position.set(0, 0, plan.annie.z - 0.05);
  group.add(books);

  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const house = annieHouse(M.wood, glow);
  contact(house, [[0.06, 0.04, 0.95, 0.8, 0.7]]);
  put(house, plan.house);
  group.add(house);

  let menu = shot.menu;
  const items = new Map<MenuKey, { holder: THREE.Group; item: DeskItem }>();
  for (const key of menu) {
    if (items.has(key) || !ITEMS[key]) continue;
    const item = ITEMS[key].make(M, ctx.layout);
    const holder = new THREE.Group();
    holder.add(item.group);
    put(holder, plan.spots[key]);
    group.add(holder);
    items.set(key, { holder, item });
  }
  const order = (Object.keys(plan.spots) as MenuKey[]).filter((k) => items.has(k));

  const staging: DeskStaging = {
    annie: { at: V(0, BOOKS_TOP, plan.annie.z), yaw: 0, scale: plan.annie.scale },
    frame: new THREE.Box3(plan.frame[0].clone(), plan.frame[1].clone()),
    pitch: plan.pitch,
  };

  const touchables: DeskTouchable[] = order.map((key) => ({ id: key, label: ITEMS[key].label, object: items.get(key)!.holder, tap: { on: "menu", key } }));
  touchables.push({ id: "annie-house", label: "Nhà của Annie", object: house, tap: null });

  return {
    group,
    staging,
    touchables: () => touchables,
    update(next) {
      if (next.type !== "home" || next.menu.join() !== menu.join()) return false;
      menu = next.menu;
      return true;
    },
    tick(t) {
      const slot = Math.floor(t / (CALL + REST));
      const u = t - slot * (CALL + REST);
      order.forEach((key, i) => {
        const { item } = items.get(key)!;
        const called = !ctx.still && order.length > 0 && slot % order.length === i;
        const k = called ? ss(0, 0.35, u) * ss(CALL, CALL - 0.45, u) : 0;
        item.play(k, u);
        item.group.position.y = 0.16 * k * Math.abs(Math.sin(u * 4.2)) * ss(1.7, 1.2, u);
      });
    },
    dispose() {
      disposeTree(group);
      glow.dispose();
      for (const m of Object.values(M)) m.dispose();
    },
  };
};

/** Annie đứng gọn một phía, phần còn lại của bàn để trống cho nội dung HTML. */
export const createAside: DeskSetFactory<Extract<DeskShot, { type: "aside" }>> = (_shot, ctx): DeskSet => {
  const M = makeMaterials();
  const group = new THREE.Group();
  const wide = ctx.layout === "wide";
  const books = bookStack(M);
  const star = starItem(M);
  const pens = pencilPot(M);
  const starSpot = new THREE.Group();
  starSpot.add(star.group);
  group.add(books, starSpot, pens);
  const x = wide ? -4.6 : 0;
  books.position.set(x, 0, -0.6);
  put(starSpot, wide ? [-7.0, 2.4, 0.2, 0.9] : [-3.1, 0.2, 0.2, 0.9]);
  put(pens, wide ? [-7.2, -1.6, 0, 1] : [3.1, -0.9, 0, 1.05]);

  // hộp khung kéo dài về phía trống để máy quay tự đẩy Annie sang một bên / lên trên
  const frame = wide ? new THREE.Box3(V(-7.6, 0, -1), V(8.6, 4.4, 3.4)) : new THREE.Box3(V(-3.9, 0, -1), V(3.9, 2, ctx.layout === "slim" ? 13.5 : 11));
  return {
    group,
    staging: { annie: { at: V(x, BOOKS_TOP, -0.55), yaw: wide ? 0.22 : 0, scale: 1.4 }, frame, pitch: wide ? 0.3 : 0.55 },
    touchables: () => [],
    update: (next) => next.type === "aside",
    tick: () => {},
    dispose() {
      disposeTree(group);
      for (const m of Object.values(M)) m.dispose();
    },
  };
};
