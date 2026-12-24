/**
 * Sân khấu đếm. Số luôn được DIỄN bằng vật thật:
 *  mats    đếm, cộng (hai khay trượt lại khít vào nhau), trừ (từng cái nhảy vào giỏ), chia đều (phát lần lượt vào đĩa)
 *  split   một khay đầy tách làm nhiều phần
 *  stacks  kệ gỗ nhiều cột, tầng thẳng hàng nên nhìn là so được
 *  baskets mỗi con vật nhảy vào giỏ của nhóm mình
 */
import * as THREE from "three";
import type { GroupsStage, StageBase } from "@proannie/edukit/stage";
import { C, Parts, V, contact, lathe, mix, rbox, ss } from "../kit";
import { Actor, countOff, groundShadows } from "./actor";
import { boxOf, felt, range, tone, type Show, type Stagehand } from "./common";
import type { DeskLayout } from "../set";
import type { Move } from "./reel";

type Hand = Stagehand & { script: StageBase & GroupsStage };

export function createGroups(h: Hand): Show {
  const { groups, layout } = h.script;
  if (layout === "stacks") return shelf(h);
  if (layout === "baskets") return baskets(h);
  // nhiều nhóm bằng nhau = chia đều vào đĩa; một hoặc hai số hạng = khay
  if (layout === "mats" && h.script.kind === "equal_groups") return plates(h);
  return trays(h, layout === "split" && groups.length > 1);
}

// ---------------------------------------------------------------- khay bậc thang

interface Tray {
  group: THREE.Group;
  width: number;
  /** Chỗ đứng của món thứ i, trong hệ của khay. */
  seats: THREE.Vector3[];
}

export interface TrayPlan {
  /** Số hàng trong mỗi khay. */
  rows: number;
  /** Mỗi nhóm một khay riêng, khay này đứng trên khay kia thay vì cạnh nhau. */
  lanes: boolean;
  cell: number;
  /** Khe giữa hai khay khi còn tách rời. */
  spread: number;
}

/**
 * Xếp khay sao cho nhìn là thấy nhóm: một hàng duy nhất nếu món còn đủ to; không vừa thì (máy dọc) mỗi nhóm trọn một hàng.
 * Chẻ nhóm thành hai hàng bậc thang là cách cuối, vì lúc đó hàng ngang cắt qua màu của nhóm.
 */
export function planTrays(layout: DeskLayout, half: number, counts: readonly number[], basket: boolean): TrayPlan {
  const n = counts.length;
  const total = counts.reduce((a, b) => a + b, 0);
  const slim = layout === "slim";
  const spread = slim ? 0.45 : 0.62;
  // điện thoại: giỏ đứng trước khay nên khay được cả bề ngang
  const room = half * 2 - (n - 1) * spread - n * 0.3 - (basket && !slim ? 2.3 : 0);
  if (total <= 6 && (!slim || room / total >= 0.9)) return { rows: 1, lanes: false, cell: Math.min(1.95, room / total), spread };
  const most = Math.max(...counts);
  if (layout !== "wide" && !basket && n > 1 && n <= 3 && most <= 6) return { rows: 1, lanes: true, cell: Math.min(n > 2 ? 1.2 : 1.35, (half * 2 - 0.3) / most), spread };
  // máy ngang luôn tối đa hai hàng: 10 thành 5 trên 5, dễ đếm hơn 3-3-3-1
  const rows = layout === "wide" || total <= (slim ? 10 : 16) ? 2 : total <= 15 ? 3 : 4;
  const cols = counts.reduce((a, c) => a + Math.ceil(c / rows), 0);
  return { rows, lanes: false, cell: Math.min(1.6, room / cols), spread };
}

/** Khay gỗ có bậc như khán đài: hàng sau cao hơn nên món nào cũng nhìn thấy trọn. lift: kê cả khay cao thêm. */
function buildTray(h: Hand, count: number, rows: number, cell: number, depth: number, lift: number, color: number): Tray {
  const group = new THREE.Group();
  const cols = Math.ceil(count / rows);
  const width = cols * cell + cell * 0.12;
  const rise = cell * 0.4;
  const wood = new Parts();
  const cloth = new Parts();
  const seats: THREE.Vector3[] = [];
  range(rows).forEach((r) => {
    const top = 0.2 + lift + r * rise;
    const z = -r * depth;
    // bậc sau thụt vào dưới bậc trước một chút để không hở khe
    wood.add(rbox(width, top, depth + (r ? 0.12 : 0), 0.07, 4), r % 2 ? 0xb97a45 : 0xc98a50, { p: [0, top / 2, z + (r ? 0.06 : 0)] }, 0.1);
    cloth.add(rbox(width - 0.16, 0.06, depth - 0.18, 0.028, 3), color, { p: [0, top + 0.012, z] });
    const here = Math.min(cols, count - r * cols);
    for (let c = 0; c < here; c++) {
      const x = (c - (cols - 1) / 2) * cell;
      // chỗ lún mềm trong nỉ: món đi rồi vẫn thấy chỗ trống, màu tan hết vào nỉ trước khi tới mép
      const R = cell * 0.4;
      const dent: [number, number][] = range(9).map((k) => [Math.max(0.0001, R * (1 - k / 8)), 0.005 * ss(0, 0.3, k / 8)]);
      cloth.add(lathe(dent, 34, false), (q) => new THREE.Color(color).multiplyScalar(mix(0.56, 1, ss(0.3, 1, Math.hypot(q.x, q.z) / R))), { p: [x, top + 0.042, z] });
      seats.push(V(x, top + 0.052, z));
    }
  });
  wood.mesh(h.M.wood, group);
  cloth.mesh(h.M.felt, group, false);
  contact(group, [[0, -((rows - 1) * depth) / 2 + 0.06, width * 0.56, (rows * depth) * 0.62, 0.6]]);
  return { group, width, seats };
}

const slide = (g: THREE.Object3D, goal: THREE.Vector3, dur = 0.9): Move => {
  const from = V();
  return {
    dur,
    start: () => from.copy(g.position),
    run: (u) => g.position.lerpVectors(from, goal, ss(0, 1, u)),
  };
};

function trays(h: Hand, split: boolean): Show {
  const { script, area, reel, M, focus } = h;
  const group = new THREE.Group();
  const total = script.groups.reduce((n, g) => n + g.count, 0);
  const slim = h.ctx.layout === "slim";
  const n = script.groups.length;
  const basket = script.takeAway > 0;
  const { rows, lanes, cell, spread } = planTrays(h.ctx.layout, area.half, script.groups.map((g) => g.count), basket);
  const depth = cell * (lanes ? 1.16 : 0.98);
  /** Khay thứ i đứng sau bao nhiêu khay khác; đứng sau thì kê cao để món phía trước không che. */
  const behind = (i: number) => (lanes ? n - 1 - i : 0);
  const stair = cell * 0.42;

  const units = script.groups.map((g, i) => ({ ...buildTray(h, g.count, rows, cell, depth, behind(i) * stair, felt(i)), prop: g.prop, count: g.count }));
  const sum = units.reduce((w, u) => w + u.width, 0);
  // điện thoại còn nhiều bàn trống phía trước: dời đồ ra gần bé, chừa khoảng trống dưới chân Annie
  const z = area.z + (slim ? 0.9 : lanes ? 0.7 : 0) + ((rows - 1) * cell) / 2 + (lanes ? ((n - 1) / 2) * (depth + spread) : 0);
  /** Tâm từng khay khi khít nhau / khi tách rời. */
  const centers = (gap: number) => {
    if (lanes) return units.map((_, i) => V(area.cx, 0, z + ((n - 1) / 2 - behind(i)) * (depth + gap)));
    let x = area.cx - (basket && !slim ? 1.15 : 0) - (sum + gap * (n - 1)) / 2;
    return units.map((u) => {
      const c = x + u.width / 2;
      x += u.width + gap;
      return V(c, 0, z);
    });
  };
  const joined = centers(0);
  const apart = centers(spread);
  const actors = units.map((u, i) => {
    u.group.position.copy((split || n === 1 ? joined : apart)[i]!);
    group.add(u.group);
    return u.seats.map((s) => {
      const a = Actor.crowd(u.prop, cell * 0.86, total).at(s.x, s.y, s.z).hide();
      u.group.add(a.root);
      return a;
    });
  });
  const flat = actors.flat();
  const grounds = units.map((u, i) => groundShadows(u.group, actors[i]!));
  const mid = (i: number) => units[i]!.group.position.clone().setY(0.8 + behind(i) * stair);

  const arrive = (i: number, budget: number) => {
    reel.push({ dur: 0, end: () => focus(mid(i)) });
    const dur = Math.min(0.52, budget / Math.max(1, actors[i]!.length));
    for (const a of actors[i]!) reel.push(a.drop(dur, 2.6));
  };

  // giỏ mây nhận những cái bị lấy đi
  let pot: THREE.Vector3 | null = null;
  const bag = new THREE.Group();
  if (basket) {
    const size = Math.min(1.05, 0.7 + script.takeAway * 0.05);
    const edge = joined[0]!.x + units[0]!.width / 2;
    pot = slim ? V(Math.min(edge, area.cx + area.half) - size, 0, z + depth / 2 + size + 1.1) : V(edge + 0.55 + size, 0, z + 0.25);
    wicker(bag, h, size, size * 0.95, 0xd8a25c);
    bag.position.copy(pot);
    group.add(bag);
  }
  const gone = flat.slice(flat.length - script.takeAway);
  const rest = flat.slice(0, flat.length - script.takeAway);
  const takeAway = () => {
    reel.push({ dur: 0, end: () => focus(pot!.clone().setY(1)) });
    const size = bag.userData.radius as number;
    [...gone].reverse().forEach((a, i) => {
      const seat = V();
      reel.push(
        a.hopTo(
          () => {
            const turn = i * 2.4;
            const r = Math.min(0.42 * size, gone.length > 1 ? 0.42 * size : 0);
            seat.set(Math.cos(turn) * r, size * (0.34 + 0.13 * Math.floor(i / 3)), Math.sin(turn) * r).add(pot!);
            return units[0]!.group.worldToLocal(seat);
          },
          Math.min(0.7, 2.8 / gone.length),
          1.5,
          0.72,
        ),
      );
    });
  };
  const merge = (gapless: boolean) => {
    reel.push({ dur: 0, end: () => focus(null) });
    units.forEach((u, i) => {
      reel.push(slide(u.group, (gapless ? joined : apart)[i]!, 0.75));
    });
    if (gapless) reel.push({ dur: 0, end: () => flat.forEach((a) => a.thud(0.5)) });
  };

  const done = new Set<string>();
  const once = (key: string, act: () => void) => {
    if (done.has(key)) return false;
    done.add(key);
    act();
    return true;
  };

  const left = Math.min(...apart.map((c, i) => c.x - units[i]!.width / 2));
  const reach = basket ? (bag.userData.radius as number) + 0.1 : 0;
  const right = Math.max(...apart.map((c, i) => c.x + units[i]!.width / 2), basket ? pot!.x + reach : -Infinity);
  const top = 0.2 + (rows - 1) * cell * 0.4 + behind(0) * stair + cell;
  const back = Math.min(...apart.map((c) => c.z)) - (rows - 1) * depth - depth / 2;
  const front = Math.max(...apart.map((c) => c.z + cell * 0.55), basket && slim ? pot!.z + reach : -Infinity);
  const box = new THREE.Box3(V(Math.min(left, area.cx - area.half * 0.7), 0, back), V(Math.max(right, area.cx + area.half * 0.7), Math.max(top, 2.2), front));

  return {
    group,
    box,
    beat(i, count) {
      const last = i === count - 1;
      let fresh = false;
      if (split) {
        fresh = once("fill", () => units.forEach((_, k) => arrive(k, 2.4 / n)));
        // mỗi nhịp một phần tách ra
        for (const k of h.script.beats[i]!.items) {
          const moved = once(`part${k}`, () => {
            reel.push({ dur: 0, end: () => focus(mid(k)) }, slide(units[k]!.group, apart[k]!, 0.8));
          });
          if (!moved && !last) countOff(reel, actors[k]!, 1.6);
          fresh ||= moved;
        }
        if (last && !fresh) units.forEach((_, k) => countOff(reel, actors[k]!, 3 / n));
        return;
      }
      const want = last ? range(n) : h.script.beats[i]!.items;
      for (const k of want) fresh = once(`in${k}`, () => arrive(k, 2.6)) || fresh;
      if (basket && i >= Math.min(1, count - 1)) fresh = once("away", takeAway) || fresh;
      if (n > 1 && last) fresh = once("join", () => merge(true)) || fresh;
      if (last && count > 1) countOff(reel, basket ? rest : flat, 3);
      else if (!fresh) for (const k of want) countOff(reel, actors[k]!, 2);
    },
    recount: () => countOff(reel, basket ? rest : flat, 3.6, 0.5),
    tick: (_t, dt) => {
      flat.forEach((a) => a.tick(dt));
      grounds.forEach((g) => g());
    },
  };
}

/** Giỏ mây: thân loe, nan đan nổi, vành bện. Đáy ở y = 0. */
function wicker(g: THREE.Group, h: Stagehand, r: number, height: number, color: number): void {
  const p = new Parts();
  const c = new THREE.Color(color);
  const dark = c.clone().multiplyScalar(0.72).getHex();
  const at = (u: number) => r * (0.74 + 0.26 * Math.sin((u * Math.PI) / 2));
  const weave = 7;
  const around = 60;
  // thân: mặt tiện gợn sóng theo nan, liền một lưới
  const body = new THREE.CylinderGeometry(1, 1, 1, around, weave * 3, true);
  const pos = body.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getY(i) + 0.5;
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    const row = Math.floor(Math.min(0.999, u) * weave);
    const bulge = Math.sin(((u * weave) % 1) * Math.PI) * Math.sin(a * 12 + row * Math.PI);
    const rr = at(u) + 0.026 * r * bulge;
    pos.setXYZ(i, Math.cos(a) * rr, 0.04 + u * (height - 0.08), Math.sin(a) * rr);
  }
  body.computeVertexNormals();
  p.add(body, (q) => {
    const u = (q.y - 0.04) / (height - 0.08);
    const a = Math.atan2(q.z, q.x);
    const row = Math.floor(Math.min(0.999, Math.max(0, u)) * weave);
    return c.clone().multiplyScalar(0.86 + 0.2 * Math.sin(((u * weave) % 1) * Math.PI) * (0.5 + 0.5 * Math.sin(a * 12 + row * Math.PI)));
  });
  // lòng giỏ và đáy
  p.add(lathe([[at(1) * 0.955, height - 0.03], [at(0.5) * 0.93, height * 0.5], [at(0) * 0.9, 0.1], [0.0001, 0.09]], 52, false), dark);
  p.add(new THREE.TorusGeometry(at(0) * 0.985, 0.05, 8, 60).rotateX(Math.PI / 2), dark, { p: [0, 0.05, 0] });
  // vành bện: hai sợi xoắn vào nhau
  for (const phase of [0, Math.PI]) {
    const turns = 18;
    const pts = range(108).map((i) => {
      const a = (i / 108) * Math.PI * 2;
      const w = a * turns + phase;
      const rr = at(1) + 0.045 * Math.cos(w);
      return V(Math.cos(a) * rr, height + 0.045 * Math.sin(w), Math.sin(a) * rr);
    });
    p.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 126, 0.062, 5, true), phase ? c.getHex() : c.clone().multiplyScalar(0.88).getHex());
  }
  p.mesh(h.M.wood, g);
  contact(g, [[0.03, 0.04, r * 1.18, r * 1.1, 0.7]]);
  g.userData.radius = r;
}

// ---------------------------------------------------------------- chia đều vào đĩa

/** Chỗ ngồi trong đĩa, kiểu mặt xúc xắc; đơn vị = nửa ô. */
const DICE: [number, number][][] = [
  [[0, 0]],
  [[-1, 0], [1, 0]],
  [[-1, 0.55], [1, 0.55], [0, -1]],
  [[-1, 0.75], [1, 0.75], [-1, -0.95], [1, -0.95]],
  [[-1.7, 0.8], [0, 0.8], [1.7, 0.8], [-0.9, -0.95], [0.9, -0.95]],
];

function plates(h: Hand): Show {
  const { script, area, reel, M, focus } = h;
  const group = new THREE.Group();
  const n = script.groups.length;
  const each = script.groups[0]!.count;
  const total = n * each;
  const perRow = h.ctx.layout === "wide" ? (n <= 5 ? n : Math.ceil(n / 2)) : n <= 3 ? n : Math.ceil(n / (n > 6 ? 3 : 2));
  const lines = Math.ceil(n / perRow);
  const step = Math.min(3.9, (area.half * 2) / perRow);
  const R = Math.min(1.78, step * 0.46);
  // nhiều hơn năm cái thì xếp vòng tròn quanh đĩa
  const ring = each > 5;
  const seats: [number, number][] = ring
    ? range(each).map((i) => {
        const inner = each > 9 && i >= Math.ceil(each * 0.7);
        const m = inner ? each - Math.ceil(each * 0.7) : each > 9 ? Math.ceil(each * 0.7) : each;
        const a = ((inner ? i - Math.ceil(each * 0.7) : i) / m) * Math.PI * 2 + Math.PI / 2;
        const rr = inner ? 0.3 : 0.68;
        return [Math.cos(a) * rr, Math.sin(a) * rr];
      })
    : DICE[each - 1]!.map(([x, z]) => [(x / (each === 5 ? 2.75 : 2.2)) * 0.98, (z / 2.2) * 0.92]);
  const size = R * (ring ? 0.46 : [1.15, 0.82, 0.72, 0.7, 0.5][each - 1]!);

  const lineGap = R * 2.15;
  const front = area.z + ((lines - 1) * lineGap) / 2 + (lines === 1 ? 0.3 : 0.4);
  const spots = range(n).map((i) => {
    const line = Math.floor(i / perRow);
    const here = Math.min(perRow, n - line * perRow);
    return V(area.cx + ((i % perRow) - (here - 1) / 2) * step, 0, front - (lines - 1 - line) * lineGap);
  });
  spots.forEach((s, i) => {
    const holder = new THREE.Group();
    holder.position.copy(s);
    const p = new Parts();
    const dish = [[0.0001, 0.02], [R * 0.6, 0.02], [R * 0.64, 0.05], [R * 0.95, 0.15], [R, 0.19], [R * 0.985, 0.225], [R * 0.93, 0.21], [R * 0.7, 0.115], [R * 0.62, 0.1], [0.0001, 0.1]] as [number, number][];
    p.add(lathe(dish, 64, false), (q) => new THREE.Color(Math.hypot(q.x, q.z) > R * 0.9 && q.y > 0.13 ? tone(i) : 0xfbf1dd));
    p.mesh(M.ceramic, holder);
    contact(holder, [[0.03, 0.05, R * 1.1, R * 1.05, 0.6]]);
    group.add(holder);
  });

  // cả đống chờ sẵn ở khay phía sau, rồi phát từng cái một ra đĩa
  const heapZ = front - (lines - 1) * lineGap - R;
  // hai hàng bằng nhau khi đông, để không có vài món lẻ đứng chen phía trước
  const heapCols = total <= (h.ctx.layout === "slim" ? 6 : 8) ? total : Math.ceil(total / (h.ctx.layout === "slim" && total > 14 ? 3 : 2));
  const heapRows = Math.ceil(total / heapCols);
  const heapStep = Math.min(1.15, (area.half * 2 - 0.4) / heapCols);
  const heapLane = heapStep * 0.86;
  const board = new THREE.Group();
  const bw = heapCols * heapStep + 0.4;
  const bd = heapRows * heapLane + 0.35;
  new Parts().add(rbox(bw, 0.16, bd, 0.07, 4), C.oakLight, { p: [0, 0.08, 0] }).mesh(M.wood, board);
  new Parts().add(rbox(bw - 0.2, 0.05, bd - 0.2, 0.024, 3), felt(3), { p: [0, 0.165, 0] }).mesh(M.felt, board, false);
  contact(board, [[0.02, 0.04, bw * 0.55, bd * 0.68, 0.58]]);
  board.position.set(area.cx, 0, heapZ - bd / 2 - 0.25);
  group.add(board);

  const small = Math.min(1, (heapStep * 0.98) / size);
  const actors = range(total).map((i) => {
    const a = Actor.crowd(script.groups[0]!.prop, size, total);
    const row = Math.floor(i / heapCols);
    const here = Math.min(heapCols, total - row * heapCols);
    a.at(area.cx + ((i % heapCols) - (here - 1) / 2) * heapStep, 0.19, board.position.z + (row - (heapRows - 1) / 2) * heapLane).hide();
    a.body.position.y = 0;
    group.add(a.root);
    return a;
  });
  const seatOf = (i: number) => {
    const plate = i % n;
    const [x, z] = seats[Math.floor(i / n)]!;
    return spots[plate]!.clone().add(V(x * R, 0.12, z * R));
  };

  let filled = false;
  let dealt = 0;
  const heap = () => {
    filled = true;
    reel.push({ dur: 0, end: () => focus(board.position.clone().setY(0.5)) });
    const dur = Math.min(0.3, 1.8 / total);
    for (const a of actors) {
      const drop = a.drop(dur, 1.6);
      // món ở khay chờ nhỏ hơn: đủ chỗ xếp thẳng hàng
      reel.push({ ...drop, run: (u) => (drop.run!(u), a.root.scale.multiplyScalar(small)) });
    }
  };
  const deal = (upTo: number, seconds: number) => {
    const count = upTo - dealt;
    if (count <= 0) return;
    reel.push({ dur: 0, end: () => focus(V(area.cx, 0.4, front)) });
    const dur = Math.min(0.55, seconds / count);
    for (; dealt < upTo; dealt++) {
      const k = dealt;
      reel.push(actors[k]!.hopTo(() => seatOf(k), dur, 1.3, 1));
    }
    if (dealt === total) {
      reel.push({
        dur: 0.35,
        run: (u) => {
          const s = Math.max(0.001, 1 - u);
          board.scale.set(s, s, s);
        },
        end: () => (board.visible = false),
      });
    }
  };
  const byPlate = range(n).flatMap((p) => actors.filter((_, i) => i % n === p));
  const box = boxOf(area.cx, Math.max((perRow * step) / 2 - (step / 2 - R), area.half * 0.72), Math.max(2.1, 0.2 + size), heapZ - bd - 0.25, front + R);

  return {
    group,
    box,
    pitch: Math.max(area.pitch, 0.44),
    beat(i, count) {
      if (!filled) heap();
      if (count === 1) return deal(total, 3.4);
      // nhịp đầu: cả đống; các nhịp sau phát đều theo từng vòng
      const rounds = Math.ceil((each * i) / (count - 1));
      const before = dealt;
      deal(rounds * n, 3);
      if (dealt === before && i > 0) countOff(reel, byPlate, 2.6);
    },
    recount: () => countOff(reel, byPlate, 3.8, 0.45),
    tick: (_t, dt) => actors.forEach((a) => a.tick(dt)),
  };
}

// ---------------------------------------------------------------- kệ so sánh

function shelf(h: Hand): Show {
  const { script, area, reel, M, focus } = h;
  const group = new THREE.Group();
  const n = script.groups.length;
  const most = Math.max(...script.groups.map((g) => g.count));
  const per = Math.ceil(most / (most <= 6 ? 6 : 5)); // mỗi tầng một, hai, ba... món
  const tiers = Math.ceil(most / per);
  const tall = h.ctx.layout === "wide" ? 5.2 : 4.4;
  const cell = Math.min(1.12, tall / tiers, (area.half * 2 - 0.6 - (n - 1) * 0.24) / (n * per));
  const bay = Math.max(cell * per + 0.1, Math.min(1.36, (area.half * 2 - 0.8) / n));
  const width = n * bay + (n + 1) * 0.16;
  const depth = Math.max(0.95, cell);
  const base = 0.3;
  const height = base + tiers * cell + 0.08;
  const total = script.groups.reduce((s, g) => s + g.count, 0);

  const wood = new Parts();
  const cabinet = new THREE.Group();
  wood.add(rbox(width + 0.5, base - 0.02, depth + 0.42, 0.09, 4), C.oak, { p: [0, (base - 0.02) / 2, 0] }, 0.12);
  // cột đứng ngăn các nhóm, đầu bo tròn
  const post = (i: number) => -width / 2 + 0.08 + i * (bay + 0.16);
  for (let i = 0; i <= n; i++) wood.add(rbox(0.16, height + 0.14, depth, 0.07, 4), C.oakLight, { p: [post(i), (height + 0.14) / 2, 0] }, 0.05);
  // mái đưa ra trước để nắng không lọt thành vệt vuông ở góc ngăn trên cùng
  wood.add(rbox(width + 0.24, 0.16, depth + 0.5, 0.075, 4), C.oak, { p: [0, height + 0.2, 0.17] });
  for (let t = 1; t < tiers; t++) for (let i = 0; i < n; i++) wood.add(rbox(bay + 0.02, 0.075, depth - 0.1, 0.034, 3), C.oakLight, { p: [post(i) + 0.08 + bay / 2, base + t * cell - 0.02, 0] });
  wood.mesh(M.wood, cabinet);
  // lưng kệ: mỗi cột một màu
  const back = new Parts();
  for (let i = 0; i < n; i++) back.add(rbox(bay + 0.12, height - base + 0.2, 0.06, 0.025, 2), felt(i), { p: [post(i) + 0.08 + bay / 2, base + (height - base) / 2 + 0.07, -depth / 2 + 0.05] });
  back.mesh(M.felt, cabinet);
  contact(cabinet, [[0.05, 0.05, (width + 0.5) * 0.56, depth * 0.95, 0.66]]);
  cabinet.position.set(area.cx, 0, area.z);
  group.add(cabinet);

  const cols = script.groups.map((g, i) =>
    range(g.count).map((k) => {
      const tier = Math.floor(k / per);
      const x = post(i) + 0.08 + bay / 2 + ((k % per) - (per - 1) / 2) * cell;
      const a = Actor.crowd(g.prop, cell * 0.87, total).at(area.cx + x, base + tier * cell + 0.02, area.z + 0.04).hide();
      group.add(a.root);
      return a;
    }),
  );
  const seen = new Set<number>();
  const fill = (i: number, seconds: number) => {
    seen.add(i);
    reel.push({ dur: 0, end: () => focus(V(area.cx + post(i) + bay / 2, height * 0.45, area.z + 0.5)) });
    // bay từ phía trước vào ngăn, từ tầng dưới lên
    const dur = Math.min(0.48, seconds / cols[i]!.length);
    for (const a of cols[i]!) {
      const home = a.root.position.clone();
      reel.push(
        { dur: 0, start: () => a.root.position.set(home.x, 0.1, area.z + depth + 1.1), end: () => a.root.scale.setScalar(0.4) },
        a.hopTo(() => home, dur, Math.max(0.5, home.y * 0.4), 1),
      );
    }
  };
  return {
    group,
    box: boxOf(area.cx, Math.max(width / 2 + 0.25, area.half * 0.6), height + 0.3, area.z - depth / 2, area.z + depth / 2 + 0.25),
    pitch: h.ctx.layout === "wide" ? 0.26 : 0.34,
    beat(i, count) {
      const last = i === count - 1;
      const want = (last ? range(n) : h.script.beats[i]!.items).filter((k) => k < n);
      const fresh = want.filter((k) => !seen.has(k));
      fresh.forEach((k) => fill(k, 3 / fresh.length));
      if (!fresh.length) want.forEach((k) => countOff(reel, cols[k]!, 3 / want.length, cell * 0.12));
    },
    recount: () => cols.forEach((c) => countOff(reel, c, 3.6 / n, cell * 0.12)),
    tick: (_t, dt) => cols.forEach((c) => c.forEach((a) => a.tick(dt))),
  };
}

// ---------------------------------------------------------------- giỏ phân loại

function baskets(h: Hand): Show {
  const { script, area, reel, focus } = h;
  const group = new THREE.Group();
  const n = script.groups.length;
  const step = (area.half * 2) / n;
  const r = Math.min(1.75, step * 0.45);
  const size = r * 0.98;
  const z = area.z - 0.5;
  const colors = [0xd8a25c, 0xb98454, 0xe0b878];
  const spots = range(n).map((i) => V(area.cx + (i - (n - 1) / 2) * step, 0, z));
  spots.forEach((s, i) => {
    const g = new THREE.Group();
    wicker(g, h, r, r * 0.5, colors[i]!);
    // đệm nỉ trong giỏ: mỗi giỏ một màu
    new Parts().add(lathe([[r * 0.74, 0.12], [r * 0.76, 0.2], [r * 0.7, 0.27], [r * 0.5, 0.31], [0.0001, 0.32]], 48, false), felt(i)).mesh(h.M.felt, g, false);
    g.position.copy(s);
    group.add(g);
  });

  const items = script.groups.flatMap((g, gi) => (g.items ?? range(g.count).map(() => g.prop)).map((key, k, all) => ({ key, gi, k, of: all.length })));
  // xếp hàng xen kẽ phía trước để không lộ nhóm
  const order = [...items].sort((a, b) => a.k - b.k || b.gi - a.gi);
  const lineZ = z + r + 1.75;
  const lineStep = Math.min(size * 1.2, (area.half * 2) / items.length);
  const small = Math.min(1, (lineStep * 0.95) / size);
  const actors = order.map((it, i) => {
    const a = Actor.crowd(it.key, size, items.length).at(area.cx + (i - (order.length - 1) / 2) * lineStep, 0, lineZ).hide();
    group.add(a.root);
    return { ...it, a };
  });
  const seat = (it: { gi: number; k: number; of: number }) => {
    if (it.of === 1) return spots[it.gi]!.clone().add(V(0, 0.3, 0.05));
    const spot = DICE[Math.min(5, it.of) - 1]![it.k]!;
    // con ngồi sau được kê cao hơn, nhìn qua đầu các bạn phía trước vẫn thấy
    const lift = it.of > 2 && spot[1] < 0 ? size * 0.34 : 0;
    return spots[it.gi]!.clone().add(V((spot[0] / 2.4) * r * (it.of === 2 ? 1.15 : 1), 0.3 + lift, (spot[1] / 2.9) * r));
  };
  let lined = false;
  const home = new Set<number>();
  const sortInto = (gi: number, seconds: number) => {
    home.add(gi);
    const mine = actors.filter((x) => x.gi === gi);
    reel.push({ dur: 0, end: () => focus(spots[gi]!.clone().setY(0.8)) });
    for (const x of mine) reel.push(x.a.hopTo(() => seat(x), Math.min(0.75, seconds / mine.length), 1.7, mine.length > 3 ? 0.74 : 0.9));
  };
  const sorted = () => range(n).flatMap((gi) => actors.filter((x) => x.gi === gi).map((x) => x.a));
  return {
    group,
    box: boxOf(area.cx, area.half * 0.97, Math.max(2.2, size + 0.4), z - r, lineZ + 0.3),
    pitch: Math.max(area.pitch, 0.42),
    beat(i, count) {
      if (!lined) {
        lined = true;
        for (const x of actors) {
          const drop = x.a.drop(Math.min(0.4, 1.5 / actors.length), 2);
          reel.push({ ...drop, run: (u) => (drop.run!(u), x.a.root.scale.multiplyScalar(small)) });
        }
      }
      const want = i === count - 1 ? range(n) : h.script.beats[i]!.items;
      const fresh = want.filter((g) => !home.has(g));
      fresh.forEach((g) => sortInto(g, 2.6 / fresh.length));
      if (!fresh.length) countOff(reel, actors.filter((x) => want.includes(x.gi)).map((x) => x.a), 2.6);
    },
    recount: () => countOff(reel, sorted(), 3),
    tick: (_t, dt) => actors.forEach((x) => x.a.tick(dt)),
  };
}
