/**
 * Bốn vật điều khiển, mỗi vật một nghĩa ở mọi cảnh: cốc giấy có dây nối tới Annie (nói chuyện), chuông đồng (xong rồi),
 * nhà nhỏ (về bàn), chìa khoá (ba mẹ). Cốc và chuông đứng thật trên bàn; nhà và chìa treo ở lớp gần mắt.
 */
import * as THREE from "three";
import type { CameraRig } from "./camera";
import { SpringVec } from "./camera";
import { C, Parts, SoftTube, V, canvas, cap, clamp, contact, craft, disposeTree, lathe, mix, rbox, sph, ss, thinShadows } from "./kit";
import { boundsOf, grow, overlapDepth, type Pt, type Rect } from "./layout";
import type { CupMode } from "./types";

const PAPER = () => craft({ rough: 0.94, grain: 0.05, bump: 0.003, rim: 0.18, side: THREE.DoubleSide });
const WOOD = () => craft({ rough: 0.6, grain: 0.14, bump: 0.004, freq: 5, rim: 0.3 });
const BRASS = () => craft({ rough: 0.27, metal: 0.72, grain: 0, bump: 0, rim: 0.5, rimColor: 0xffc070, env: 1.9, emissive: 0x6b3c08, emissiveIntensity: 0.35 });

/** Chuông: đồng thau ấm, ít soi gương hơn để khỏi ám xanh của tường; độ sáng do lượt của bé quyết định. */
const BELL_BRASS = () => craft({ rough: 0.24, metal: 0.62, grain: 0, bump: 0, rim: 0.6, rimColor: 0xffc070, env: 1.5, emissive: 0xc85a08, emissiveIntensity: 0.2 });
/** Bé im lặng chừng này giây trong lượt của mình thì cốc xin giúp mới sáng lên. */
const HELP_AFTER = 20;
/** Một hồi chuông: hai cú nhảy rồi đứng yên. */
const RING_S = 1.3;

/** Kích thước cốc: miệng rộng, cao (đơn vị vật). */
export const CUP = { mouth: 0.692, base: 0.462, height: 1.16 };
/** Cốc của Annie nhỏ hơn cốc của bé: vừa bàn tay, không che mặt. */
export const ANNIE_CUP = 0.38;
/** Cốc nằm nghiêng tự nhiên trên bàn: miệng to hơn đáy nên trục tự hất lên từng này. */
const CUP_REST = Math.asin((CUP.mouth - CUP.base) / CUP.height);
/** Cốc nằm chếch so với hướng nhìn của bé chừng này, đáy ngả về phía Annie: vẫn thấy lòng cốc sáng mà nhận ra dải cam của chiếc cốc. */
export const REST_LEAN = 0.56;
const LIFT_YAW = 0.3;

/** Bán kính thân cốc ở độ cao y. */
const cupRadius = (y: number) => mix(0.43, 0.645, y / CUP.height);

/** Cốc giấy: gốc toạ độ ở giữa đáy, miệng hướng +y. */
export function paperCup(mat: THREE.Material): THREE.Mesh {
  const r = cupRadius;
  const band = (y0: number, y1: number, color: number, out = 0) => lathePart(r(y0) + out, y0, r(y1) + out, y1, color);
  const parts = new Parts();
  function lathePart(r0: number, y0: number, r1: number, y1: number, color: number) {
    return { geo: lathe([[r0, y0], [r1, y1]], 52, false), color };
  }
  for (const b of [band(0.05, 0.31, C.cream), band(0.31, 0.88, C.coral, 0.006), band(0.88, 1.16, C.cream)]) parts.add(b.geo, b.color);
  // gờ đáy cuộn, vành miệng cuộn tròn, lòng cốc tối dần xuống đáy
  parts.add(new THREE.TorusGeometry(0.425, 0.03, 6, 44), 0xf3e2c4, { p: [0, 0.03, 0], r: [Math.PI / 2, 0, 0] });
  parts.add(new THREE.TorusGeometry(0.645, 0.046, 10, 56), 0xfffaf0, { p: [0, CUP.height, 0], r: [Math.PI / 2, 0, 0] });
  const lit = new THREE.Color(0xfbe6c2);
  const deep = new THREE.Color(0xd2a468);
  parts.add(lathe([[0.63, 1.16], [0.56, 0.8], [0.49, 0.44], [0.43, 0.12], [0.36, 0.075], [0.0001, 0.07]], 44, false), (p) => deep.clone().lerp(lit, ss(0.02, 1, p.y)));
  parts.add(new THREE.CircleGeometry(0.42, 40), 0xead6b2, { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0] });
  parts.add(sph(0.06, 10, 6), 0xfff0d2, { p: [0, 0.005, 0], s: [1, 0.7, 1] }); // nút thắt dây
  return parts.mesh(mat);
}

/** Căn nhà của Annie: mái ngói san hô, cửa xanh, cửa sổ sáng đèn. Đứng trên y = 0, cao khoảng 1,5. */
export function annieHouse(wood: THREE.Material, glow: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const p = new Parts();
  const wall = new THREE.Shape();
  wall.moveTo(-0.5, 0.06);
  wall.lineTo(0.5, 0.06);
  wall.lineTo(0.5, 0.66);
  wall.lineTo(0, 1.17);
  wall.lineTo(-0.5, 0.66);
  wall.closePath();
  const body = new THREE.ExtrudeGeometry(wall, { depth: 0.66, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2 });
  body.translate(0, 0, -0.36);
  p.add(body, 0xf7e3bd, {}, 0.14);
  p.add(rbox(1.24, 0.1, 1, 0.045, 2), 0xb77f4b, { p: [0, 0.05, 0.02] });
  // ngói: ba hàng xếp chồng mỗi bên, viên đậm nhạt xen kẽ
  const slope = Math.atan2(0.51, 0.5);
  for (const side of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 4; i++) {
        const along = 0.13 + row * 0.27;
        const x = side * (0.7 - along * Math.cos(slope));
        const y = 0.575 + along * Math.sin(slope) + 0.012 * row;
        const tint = [0xe8604a, 0xdc5440, 0xee6d55, 0xe25a45][(i + row * 3) % 4]!;
        p.add(rbox(0.33, 0.075, 0.245, 0.034, 1), tint, { p: [x, y + 0.03, -0.375 + i * 0.25], r: [0, 0, -side * (slope - 0.11)] });
      }
    }
  }
  p.add(new THREE.CapsuleGeometry(0.075, 0.9, 4, 12), 0xc64a38, { p: [0, 1.235, 0], r: [Math.PI / 2, 0, 0] });
  p.add(rbox(0.19, 0.4, 0.19, 0.03, 1), 0xc9805a, { p: [0.33, 1.2, -0.14] }).add(rbox(0.25, 0.08, 0.25, 0.03, 1), 0xf3dcb4, { p: [0.33, 1.4, -0.14] });
  // cửa vòm xanh, bậc thềm, khung cửa sổ tròn
  const door = new THREE.Shape();
  door.moveTo(-0.13, 0);
  door.lineTo(0.13, 0);
  door.lineTo(0.13, 0.26);
  door.absarc(0, 0.26, 0.13, 0, Math.PI, false);
  door.closePath();
  const leaf = (grow: number, depth: number) => {
    const e = new THREE.ExtrudeGeometry(door, { depth, bevelEnabled: true, bevelSize: grow, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 10 });
    return e;
  };
  p.add(leaf(0.045, 0.02), 0xc98f55, { p: [-0.2, 0.1, 0.335] }).add(leaf(0.004, 0.03), 0x3f6cc4, { p: [-0.2, 0.1, 0.35] });
  p.add(sph(0.026, 8, 6), C.mustard, { p: [-0.115, 0.27, 0.405] });
  p.add(rbox(0.4, 0.07, 0.17, 0.03, 1), 0xd9a872, { p: [-0.2, 0.12, 0.44] });
  p.add(new THREE.TorusGeometry(0.135, 0.03, 8, 26), 0xc98f55, { p: [0.21, 0.4, 0.345] });
  p.add(rbox(0.026, 0.25, 0.026, 0.01, 1), 0xc98f55, { p: [0.21, 0.4, 0.352] }).add(rbox(0.25, 0.026, 0.026, 0.01, 1), 0xc98f55, { p: [0.21, 0.4, 0.352] });
  p.add(new THREE.TorusGeometry(0.085, 0.024, 8, 22), 0xc98f55, { p: [0, 0.79, 0.345] });
  p.mesh(wood, g);
  new Parts()
    .add(new THREE.CircleGeometry(0.13, 28), 0xffd98a, { p: [0.21, 0.4, 0.343] })
    .add(new THREE.CircleGeometry(0.08, 24), 0xffcf78, { p: [0, 0.79, 0.343] })
    .mesh(glow, g, false, false);
  return g;
}

/** Thêm độ trong suốt vào màu đỉnh: đặc ở dưới y0, tan hết ở y1. */
function fadeUp(g: THREE.BufferGeometry, y0: number, y1: number) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = g.attributes.color as THREE.BufferAttribute;
  const rgba = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) rgba.set([col.getX(i), col.getY(i), col.getZ(i), 0.96 * Math.pow(1 - ss(y0, y1, pos.getY(i)), 1)], i * 4);
  g.setAttribute("color", new THREE.BufferAttribute(rgba, 4));
}

function brassKey(brass: THREE.Material, cordMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const gold = 0xf2c463;
  const turn = new THREE.Group();
  g.add(turn);
  new Parts()
    .add(new THREE.TorusGeometry(0.27, 0.088, 12, 32), gold, { p: [0, -0.34, 0] })
    .add(cap(0.07, 0.72), gold, { p: [0, -1.02, 0] })
    .add(new THREE.TorusGeometry(0.075, 0.035, 10, 24), gold, { p: [0, -0.68, 0], r: [Math.PI / 2, 0, 0] })
    .add(rbox(0.26, 0.11, 0.1, 0.035), gold, { p: [0.14, -1.34, 0] })
    .add(rbox(0.19, 0.11, 0.1, 0.035), gold, { p: [0.11, -1.13, 0] })
    .mesh(brass, turn);
  new Parts().add(cap(0.024, 2.6), 0xf4e2bd, { p: [0, 1.22, 0] }).mesh(cordMat, g);
  g.userData.turn = turn;
  return g;
}

function brassBell(brass: THREE.Material, wood: THREE.Material): { group: THREE.Group; dome: THREE.Group; knob: THREE.Group } {
  const group = new THREE.Group();
  const dome = new THREE.Group();
  const knob = new THREE.Group();
  group.add(dome);
  dome.add(knob);
  new Parts().add(lathe([[0.7, 0], [0.78, 0.015], [0.8, 0.07], [0.78, 0.125], [0.7, 0.16], [0.0001, 0.17]], 44, true, 3), 0x7a4a2e).mesh(wood, group);
  new Parts()
    .add(lathe([[0.7, 0.2], [0.75, 0.21], [0.765, 0.25], [0.74, 0.34], [0.69, 0.5], [0.5, 0.74], [0.22, 0.865], [0.0001, 0.885]], 52, true, 3), 0xffa92c)
    .mesh(brass, dome);
  new Parts()
    .add(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 16), 0xe8b048, { p: [0, 0.93, 0] })
    .add(sph(0.155, 20, 14), C.coral, { p: [0, 1.08, 0], s: [1, 0.72, 1] })
    .mesh(wood, knob);
  return { group, dome, knob };
}

// ---------------------------------------------------------------- chỗ đặt

/**
 * Tìm chỗ trống cho một vật vuông cạnh `size` trong `area`: gần điểm mong muốn nhất mà không đè đa giác nào.
 * Trả kèm độ lún còn lại (0 = thoáng hẳn).
 */
export function findSpot(size: number, area: Rect, want: Pt, blocks: readonly (readonly Pt[])[], step = 16): { at: Pt; depth: number } {
  let best: { at: Pt; depth: number; cost: number } | null = null;
  const xs = steps(area.x + size / 2, area.x + area.w - size / 2, step);
  const ys = steps(area.y + size / 2, area.y + area.h - size / 2, step);
  const boxes = blocks.map((b) => (b.length ? boundsOf(b) : { x: 0, y: 0, w: -1, h: -1 }));
  for (const y of ys) {
    for (const x of xs) {
      const cost = Math.hypot(x - want[0], (y - want[1]) * 2.4);
      if (best && best.depth === 0 && cost >= best.cost) continue;
      const r = { x: x - size / 2, y: y - size / 2, w: size, h: size };
      let depth = 0;
      blocks.forEach((b, i) => {
        const q = boxes[i]!;
        if (r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y) depth = Math.max(depth, overlapDepth(r, b));
      });
      if (!best || depth < best.depth || (depth === best.depth && cost < best.cost)) best = { at: [x, y], depth, cost };
    }
  }
  return best ? { at: best.at, depth: best.depth } : { at: want, depth: size };
}

function steps(a: number, b: number, step: number): number[] {
  if (b <= a) return [(a + b) / 2];
  const n = Math.max(1, Math.round((b - a) / step));
  return Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
}

export interface Seat {
  position: THREE.Vector3;
  scale: number;
  /** Hướng miệng cốc quanh trục đứng. */
  yaw?: number;
}

/** Vật đường kính `width` (đơn vị vật) đứng trên bàn, hiện ra rộng `px` với tâm ở (x, y) trên màn hình. */
export function seatOnDesk(rig: CameraRig, x: number, y: number, px: number, width: number, midHeight: number): Seat {
  const ray = rig.ray(x, y);
  const position = V();
  let scale = 1;
  for (let i = 0; i < 4; i++) {
    const h = midHeight * scale;
    const t = ray.direction.y < -0.02 ? (h - ray.origin.y) / ray.direction.y : 30;
    ray.at(t, position);
    scale = px / rig.pxPerUnit(position) / width;
  }
  position.y = 0;
  return { position, scale };
}

/** Cốc nằm trên bàn, MIỆNG cốc (phần bé thấy) trong ô `px` có tâm (x, y). `lean`: lệch khỏi hướng nhìn, dương = miệng quay ra phải, đáy về phía trái. */
export function seatCup(rig: CameraRig, x: number, y: number, px: number, lean: number): Seat {
  const s = seatOnDesk(rig, x, y, px, (CUP.mouth + 0.02) * 2, CUP.mouth);
  const eye = rig.goal.position;
  const yaw = Math.atan2(eye.x - s.position.x, eye.z - s.position.z) + lean;
  s.position.x -= Math.sin(yaw) * CUP.height * 0.5 * s.scale;
  s.position.z -= Math.cos(yaw) * CUP.height * 0.5 * s.scale;
  return { ...s, yaw };
}

/** Vật lơ lửng trước mặt bé ở khoảng cách `depth` tính từ máy quay. */
export function seatInAir(rig: CameraRig, x: number, y: number, px: number, width: number, depth: number): Seat {
  const ray = rig.ray(x, y);
  const position = ray.at(depth, V());
  let scale = px / rig.pxPerUnit(position) / width;
  // không để vật chìm xuống mặt bàn: kéo dần về phía máy quay
  for (let i = 0; i < 24 && position.y < width * 0.62 * scale; i++) {
    ray.at((depth *= 0.96), position);
    scale = px / rig.pxPerUnit(position) / width;
  }
  return { position, scale };
}

/** Cốc bé đang cầm: miệng cốc tròn trong ô `px` tâm (x, y), thân lùi về phía Annie. */
export function liftCup(rig: CameraRig, x: number, y: number, px: number, depth: number): Seat {
  const s = seatInAir(rig, x, y, px, (CUP.mouth + 0.02) * 2, depth);
  s.position.x -= Math.sin(LIFT_YAW) * CUP.height * 0.5 * s.scale;
  s.position.z -= Math.cos(LIFT_YAW) * CUP.height * 0.5 * s.scale;
  return { ...s, yaw: LIFT_YAW };
}

/**
 * Dây chùng: buộc ở nút giữa đáy hai cốc, luôn đi RA khỏi đáy rồi mới võng xuống nằm trên bàn, nên không bao giờ xuyên thành cốc.
 * Cốc của Annie úp thì đáy ngửa lên: dây vắt qua mép đáy, buông xuống bên ngoài thành cốc.
 */
export function looseString(hers: THREE.Matrix4, mine: THREE.Matrix4): (u: number) => THREE.Vector3 {
  const a = V(0, -ANNIE_CUP * 0.42, 0).applyMatrix4(hers);
  const b = V().applyMatrix4(mine);
  const small = ANNIE_CUP * V().setFromMatrixScale(hers).x;
  const big = V().setFromMatrixScale(mine).x;
  const floor = Math.max(0.026, big * 0.028);
  const outA = V(0, -1, 0).transformDirection(hers);
  const outB = V(0, -1, 0).transformDirection(mine);
  // dây rời đáy cốc bé rồi chạm bàn ở đây
  const land = b.clone().addScaledVector(outB, 0.62 * big).setY(floor);
  const away = land.clone().sub(a).setY(0);
  const reach = away.length();
  away.normalize();
  const over = ss(0.3, 0.9, outA.y);
  const pts = [a.clone()];
  const step = (r: number, y: number) => pts.push(a.clone().addScaledVector(away, Math.min(r, reach * 0.8)).setY(Math.max(floor, y)));
  if (over > 0) {
    const h = CUP.height * small;
    step(0.24 * small, a.y + 0.075 * small * over);
    step(0.5 * small, mix(a.y - 0.1 * small, a.y - 0.02 * small, over));
    step(0.76 * small, a.y - 0.42 * h);
    step(0.98 * small, floor + 0.1 * h);
    step(1.3 * small, floor);
  } else {
    // cốc trong tay: dây võng xuống rồi nằm trên bàn; hoà mềm để không có góc gãy ở chỗ chạm bàn
    const sag = Math.min(1.7, a.distanceTo(land) * 0.32);
    for (const u of [0.12, 0.26, 0.42, 0.58, 0.72]) {
      const d = mix(a.y, land.y, u) - Math.sin(Math.PI * u) * sag - floor;
      step(reach * u, floor + (d + Math.sqrt(d * d + 0.03)) / 2);
    }
  }
  pts.push(land, b.clone().addScaledVector(outB, 0.26 * big).setY(mix(floor, b.y, 0.62)), b.clone());
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  return (u) => {
    const p = curve.getPoint(u);
    p.y = Math.max(floor, p.y);
    return p;
  };
}

// ---------------------------------------------------------------- bộ điều khiển

const RINGS = 4;

export interface CupSeat extends Seat {
  /** true: bé đang cầm cốc lên nói, dây căng; false: cốc nằm trên bàn. */
  lifted: boolean;
}

export class Controls {
  /** Cốc của bé, chuông: nằm trong cảnh. */
  readonly world = new THREE.Group();
  /** Nhà và chìa: lớp gần mắt, đơn vị px. */
  readonly near = new THREE.Group();
  readonly cup = new THREE.Group();
  readonly bell = new THREE.Group();
  readonly house = new THREE.Group();
  readonly key = new THREE.Group();
  /** Cốc phía Annie: cầm tay hoặc úp cạnh chân. */
  readonly annieCup = new THREE.Group();

  private paper = PAPER();
  private wood = WOOD();
  private brass = BRASS();
  private bellBrass = BELL_BRASS();
  private windowGlow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  private glowMat: THREE.MeshBasicMaterial;
  /** Vũng sáng trên mặt bàn dưới miệng cốc và quanh chuông. */
  private haloMat: THREE.MeshBasicMaterial;
  private bellHaloMat: THREE.MeshBasicMaterial;
  private cupBody = new THREE.Group();
  private cupShadow = new THREE.Group();
  private string: SoftTube;
  private rings: THREE.InstancedMesh;
  private bellParts: ReturnType<typeof brassBell>;
  private keyTurn: THREE.Group;

  private mode: CupMode = "off";
  private level = 0;
  private loud = 0;
  private glow = 0;
  private lift = 0;
  private phase = 0;
  private cupSeat: CupSeat = { position: V(0, 0, 5), scale: 1, lifted: false };
  private bellSeat: Seat = { position: V(5, 0, 4), scale: 1 };
  private cupPos = new SpringVec();
  private cupScale = 1;
  private cupYaw = 0;
  private fresh = true;
  private bellOn = false;
  private bellTurn = false;
  private bellGrow = 0;
  private bellGlow = 0;
  /** Số giây từ lúc chuông được gọi reo; quá RING_S là đã im. */
  private rung = Infinity;
  /** Số giây bé đã im lặng trong lượt của mình. */
  private waited = 0;
  /** Món góc màn đang có con trỏ chuột ở trên. */
  hovered: "home" | "key" | null = null;
  private houseWarm = 0;
  private keyWarm = 0;
  private houseHalo = cornerHalo();
  private keyHalo = cornerHalo();
  private houseOn = false;
  private houseDrop = 0;
  private keyOn = true;
  private keyDrop = 0;
  private houseAt = { x: 60, y: 100, unit: 60 };
  private keyAt = { x: 60, y: 100, unit: 40 };
  /** 0..1: người lớn đang giữ chìa. */
  keyHold = 0;

  constructor() {
    // cốc của bé
    const cupMesh = paperCup(this.paper);
    // Rọi như đèn thật: nhân sáng chính mặt gỗ bên dưới với màu hổ phách của lòng cốc (đỏ tăng nhiều, lam gần như giữ nguyên),
    // nên vân gỗ còn nguyên và không cháy thành vàng chanh như khi cộng sáng.
    const poolMap = canvas(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (let i = 0; i <= 12; i++) {
        const k = 1 - ss(0.15, 1, i / 12);
        g.addColorStop(i / 12, `rgb(${Math.round(112 * k)},${Math.round(54 * k)},${Math.round(6 * k)})`);
      }
      c.fillStyle = "#000";
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    const pool = (w: number, d: number) => {
      const mat = new THREE.MeshBasicMaterial({ map: poolMap, color: 0, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2;
      m.renderOrder = 2;
      m.userData.ghost = true;
      m.raycast = () => {};
      return { m, mat };
    };
    // ánh sáng nằm trên chính lòng cốc: rực ở đáy, tan dần ra miệng
    const hot = new THREE.Color(0xffe58c);
    const warm = new THREE.Color(0xff8412);
    const lining = new Parts()
      .add(lathe([[0.618, 1.14], [0.55, 0.8], [0.515, 0.62], [0.48, 0.44], [0.45, 0.28], [0.42, 0.13], [0.35, 0.09], [0.2, 0.088], [0.0001, 0.088]], 40, false), (p) => {
        const core = p.y < 0.2 ? 1 - ss(0, 0.46, Math.hypot(p.x, p.z)) : 0;
        return warm.clone().lerp(hot, clamp(core * 1.1 + 0.4 * ss(0.5, 0.1, p.y)));
      })
      .geometry();
    fadeUp(lining, 0.12, 1.1);
    this.glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide, toneMapped: false });
    const glowDisc = new THREE.Mesh(lining, this.glowMat);
    glowDisc.userData.ghost = true;
    this.cupBody.add(cupMesh, glowDisc);
    this.cup.add(this.cupBody);
    contact(this.cupShadow, [[0.04, 0.55, 0.98, 1.05, 0.7]]);
    const cupPool = pool(2.9, 1.8);
    this.haloMat = cupPool.mat;
    cupPool.m.position.set(0, 0.02, CUP.height - 0.12);
    this.cupShadow.add(cupPool.m);

    // cốc của Annie
    const hers = paperCup(this.paper);
    hers.scale.setScalar(ANNIE_CUP);
    hers.position.y = -ANNIE_CUP * 0.42; // tay nắm ngang thân cốc
    this.annieCup.userData.grip = { radius: ANNIE_CUP * cupRadius(0.42), slope: 0.215 / CUP.height };
    this.annieCup.add(hers);

    this.string = new SoftTube(84, 6, 0xfff0d2, craft({ rough: 0.8, grain: 0, bump: 0, rim: 0.2, emissive: 0x6b5030, emissiveIntensity: 0.4 }));
    this.string.mesh.receiveShadow = false;
    this.string.mesh.userData.ghost = true;

    // vòng giấy dày: mặt cắt dẹt có vát chứ không phải sợi dây
    const ring = new Parts().add(lathe([[0.66, -0.21], [0.96, -0.21], [1.03, -0.14], [1.03, 0.14], [0.96, 0.21], [0.66, 0.21], [0.6, 0.14], [0.6, -0.14], [0.66, -0.21]], 36, false), 0xffffff).geometry();
    this.rings = new THREE.InstancedMesh(ring, craft({ rough: 0.8, grain: 0.05, bump: 0, rim: 0.35, vc: false, emissive: 0xff9a3c, emissiveIntensity: 0.22 }), RINGS);
    this.rings.frustumCulled = false;
    this.rings.castShadow = false;
    const tints = [C.coral, C.mustard, 0xfff1d6, 0x5fa39a];
    tints.forEach((c, i) => this.rings.setColorAt(i, new THREE.Color(c)));

    this.bellParts = brassBell(this.bellBrass, this.wood);
    const bellPool = pool(4.2, 3.3);
    this.bellHaloMat = bellPool.mat;
    bellPool.m.position.y = 0.02;
    this.bell.add(this.bellParts.group, bellPool.m);
    contact(this.bell, [[0.05, 0, 1.15, 1.1, 0.62]]); // nằm lại trên bàn khi chuông nhảy
    this.world.add(this.cup, this.cupShadow, this.annieCup, this.string.mesh, this.rings, this.bell);

    // nhà treo dây
    const house = annieHouse(this.wood, this.windowGlow);
    new Parts()
      .add(new THREE.TorusGeometry(0.075, 0.022, 10, 24), C.brass, { p: [0, 1.38, 0] })
      .add(cap(0.02, 3), 0xf4e2bd, { p: [0, 2.95, 0] })
      .mesh(this.wood, house);
    this.house.add(house);
    const key = brassKey(this.brass, this.wood);
    this.keyTurn = key.userData.turn as THREE.Group;
    this.key.add(key);
    this.near.add(this.houseHalo, this.keyHalo, this.house, this.key);
    this.near.traverse((o) => (o.castShadow = o.receiveShadow = false));
    thinShadows(this.world);
    thinShadows(this.annieCup);
  }

  get cupMode(): CupMode {
    return this.mode;
  }

  setCup(mode: CupMode, level = 0) {
    this.mode = mode;
    this.level = clamp(level);
  }

  /** Chuông nhảy hai cái và lắc reo, như thể tự gọi bé. */
  ringBell() {
    if (this.bellOn) this.rung = 0;
  }

  setVisible(v: { bell: boolean; bellTurn: boolean; house: boolean; key: boolean }) {
    if (!v.bellTurn || !this.bellTurn) this.waited = 0;
    this.bellOn = v.bell;
    this.bellTurn = v.bellTurn;
    this.houseOn = v.house;
    this.keyOn = v.key;
  }

  /** Góc treo nhà và chìa theo khổ màn; trả vùng chạm của chúng. */
  layoutNear(w: number, h: number): { house: Rect; key: Rect } {
    const small = Math.min(w, h) < 520;
    const unit = small ? 60 : 76;
    const hw = unit * 1.72;
    const hh = unit * 1.5;
    const top = small ? 22 : 24;
    this.houseAt = { x: 12 + hw / 2, y: h - top - hh, unit };
    const ku = small ? 36 : 44;
    this.keyAt = { x: w - 40, y: h - (small ? 16 : 18), unit: ku };
    return {
      house: { x: 8, y: top - 12, w: hw + 12, h: hh + 20 },
      key: { x: w - 40 - 32, y: 0, w: 64, h: Math.max(64, ku * 1.5 + 26) },
    };
  }

  seat(cup: CupSeat, bell: Seat | null) {
    this.cupSeat = cup;
    if (bell) this.bellSeat = bell;
  }

  /** Đặt ngay mọi thứ vào chỗ, không bay (cảnh đầu tiên, xoay máy). */
  snap() {
    this.fresh = true;
  }

  tick(t: number, dt: number, still: boolean, viewHeight: number) {
    const ease = (from: number, to: number, speed: number) => (still || this.fresh ? to : from + (to - from) * (1 - Math.exp(-dt * speed)));
    const listening = this.mode === "listening";
    this.lift = ease(this.lift, this.cupSeat.lifted ? 1 : 0, 6);
    this.loud = ease(this.loud, listening ? this.level : 0, this.level > this.loud ? 16 : 5);
    const breathe = still ? 0.9 : 0.86 + 0.14 * Math.sin(t * 2.6);
    // lượt làm bài: chuông "xong rồi" là đích chính, cốc "xin giúp" chỉ âm ỉ cho tới khi bé im lặng lâu
    if (this.mode === "invite") this.waited += dt;
    else this.waited = 0;
    const working = this.bellOn && this.bellTurn;
    const invite = working ? mix(0.3, breathe, ss(HELP_AFTER, HELP_AFTER + 2, this.waited)) : breathe;
    this.glow = ease(this.glow, listening ? 0.85 + 0.4 * this.loud : this.mode === "invite" ? invite : this.mode === "busy" ? 0.22 : 0, 8);
    this.bellGlow = ease(this.bellGlow, working && this.mode === "invite" ? breathe : 0, 6);

    this.tickCup(t, dt, still);
    this.tickString(t, dt, still);
    this.tickBell(t, dt, still, ease);

    // nhà và chìa thả xuống / kéo lên bằng chính sợi dây của nó
    this.houseDrop = ease(this.houseDrop, this.houseOn ? 1 : 0, 6);
    this.keyDrop = ease(this.keyDrop, this.keyOn ? 1 : 0, 6);
    const hide = (a: { unit: number }, d: number) => (1 - d) * a.unit * 3.4;
    this.house.visible = this.houseDrop > 0.01;
    this.house.position.set(this.houseAt.x, this.houseAt.y + hide(this.houseAt, this.houseDrop), 0);
    this.house.scale.setScalar(this.houseAt.unit);
    this.houseWarm = ease(this.houseWarm, this.hovered === "home" ? 1 : 0, 9);
    this.keyWarm = ease(this.keyWarm, this.hovered === "key" ? 1 : 0, 9);
    this.house.rotation.set(0.16, 0.36 - 0.2 * this.houseWarm, still ? 0 : 0.022 * Math.sin(t * 1.1) + 0.05 * this.houseWarm * Math.sin(t * 5));
    this.windowGlow.color.setScalar(1 + 0.5 * this.houseWarm);
    warm(this.houseHalo, this.houseAt.x, this.house.position.y + this.houseAt.unit * 0.55, this.houseAt.unit * 3.1, this.house.visible ? this.houseWarm : 0);
    this.key.visible = this.keyDrop > 0.01 && viewHeight > 0;
    this.key.position.set(this.keyAt.x, this.keyAt.y + hide(this.keyAt, this.keyDrop), 0);
    this.key.scale.setScalar(this.keyAt.unit);
    this.key.rotation.set(0, -0.38, still ? 0 : 0.03 * Math.sin(t * 0.9 + 1) + 0.09 * this.keyWarm * Math.sin(t * 5));
    warm(this.keyHalo, this.keyAt.x, this.key.position.y - this.keyAt.unit * 0.8, this.keyAt.unit * 3, this.key.visible ? this.keyWarm : 0);
    this.keyTurn.rotation.y = this.keyHold * Math.PI;
    this.fresh = false;
  }

  private tickCup(t: number, dt: number, still: boolean) {
    const s = this.cupSeat;
    if (this.fresh || still) {
      this.cupPos.set(s.position);
      this.cupScale = s.scale;
      this.cupYaw = s.yaw ?? 0;
    } else {
      this.cupPos.step(s.position, 0.3, dt);
      this.cupScale += (s.scale - this.cupScale) * (1 - Math.exp(-dt * 7));
      this.cupYaw += ((s.yaw ?? 0) - this.cupYaw) * (1 - Math.exp(-dt * 7));
    }
    const k = this.lift;
    const pulse = this.mode === "invite" && !still ? 0.018 * Math.sin(t * 2.6) : 0;
    const size = this.cupScale * (1 + pulse + 0.05 * this.loud);
    const pitch = mix(CUP_REST, 0.02, k);
    // cốc nằm hơi chếch về phía Annie; khi cầm lên thì miệng hướng thẳng vào bé
    const yaw = this.cupYaw + (this.mode === "invite" && !still ? 0.05 * Math.sin(t * 1.3) : 0);
    const axis = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    this.cup.quaternion.setFromUnitVectors(V(0, 1, 0), axis);
    this.cup.scale.setScalar(size);
    // chỗ ngồi là tâm cốc; đẩy lùi nửa thân để đáy về đúng gốc
    const half = V().copy(axis).multiplyScalar(-CUP.height * 0.5 * size);
    this.cup.position.copy(this.cupPos.value).add(half);
    if (k < 1) this.cup.position.y = mix(CUP.base * size, this.cup.position.y, ss(0, 1, k));
    if (k > 0 && !still) this.cup.position.y += 0.03 * k * Math.sin(t * 1.7);
    this.cupShadow.position.set(this.cupPos.value.x + half.x, 0, this.cupPos.value.z + half.z);
    this.cupShadow.rotation.y = this.cupYaw;
    this.cupShadow.scale.setScalar(Math.max(0.01, this.cupScale * (1 - k)));
    this.cupShadow.visible = k < 0.96;
    this.glowMat.opacity = Math.min(1, this.glow);
    this.haloMat.color.setScalar(clamp((this.glow - 0.4) * 1.8) * 0.8 * (1 - k));
    this.cup.updateMatrixWorld(true);
  }

  private tickString(t: number, dt: number, still: boolean) {
    this.annieCup.updateWorldMatrix(true, false);
    const a = V(0, -ANNIE_CUP * 0.42, 0).applyMatrix4(this.annieCup.matrixWorld);
    const b = V().applyMatrix4(this.cup.matrixWorld);
    const taut = this.lift;
    const loose = looseString(this.annieCup.matrixWorld, this.cup.matrixWorld);
    const amp = still ? 0 : (0.02 + 0.13 * this.loud) * taut;
    const at = (u: number) => {
      const p = a.clone().lerp(b, u);
      const e = Math.sin(Math.PI * u);
      p.y += e * amp * Math.sin(u * 22 - t * 19);
      return taut > 0.999 ? p : p.lerp(loose(u), 1 - ss(0, 1, taut));
    };
    const thick = Math.max(0.026, this.cupScale * 0.028);
    this.string.update(at, () => thick);

    // vòng giấy: bé nói → vòng chạy từ cốc bé về phía Annie, to theo giọng
    const show = this.mode === "listening" ? RINGS : this.mode === "busy" ? 1 : 0;
    this.rings.visible = show > 0 && taut + (this.mode === "busy" ? 1 : 0) > 0.3;
    if (!this.rings.visible) return;
    this.rings.count = show;
    this.phase += still ? 0 : dt * (this.mode === "busy" ? 0.35 : 0.22 + 0.4 * this.loud);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < show; i++) {
      const run = (((still ? 0.12 : 0) + this.phase + i / show) % 1 + 1) % 1;
      const u = 1 - mix(0.06, 0.94, run);
      const p = at(u);
      const dir = at(Math.min(1, u + 0.02)).sub(at(Math.max(0, u - 0.02))).normalize();
      q.setFromUnitVectors(V(0, 1, 0), dir);
      const fade = ss(0, 0.12, run) * ss(1, 0.86, run);
      const s = this.cupScale * (this.mode === "busy" ? 0.16 : (0.15 + 0.2 * this.loud) * mix(1, 0.72, run)) * fade;
      m.compose(p, q, V(s, s, s));
      this.rings.setMatrixAt(i, m);
    }
    this.rings.instanceMatrix.needsUpdate = true;
  }

  private tickBell(t: number, dt: number, still: boolean, ease: (a: number, b: number, s: number) => number) {
    this.bellGrow = ease(this.bellGrow, this.bellOn ? 1 : 0, 8);
    this.bell.visible = this.bellGrow > 0.01;
    this.bell.position.copy(this.bellSeat.position);
    this.bell.scale.setScalar(this.bellSeat.scale * Math.max(0.01, this.bellGrow));
    this.rung = Math.min(RING_S, this.rung + dt);
    const r = this.rung / RING_S;
    const loud = r < 1 ? (1 - r) * (1 - r) : 0;
    const glow = Math.max(this.bellGlow, r < 1 ? ss(1, 0.7, r) : 0);
    this.bellBrass.emissiveIntensity = 0.2 + 0.55 * glow;
    this.bellHaloMat.color.setScalar(glow);
    // cú đầu cao, cú sau thấp; máy bật "giảm chuyển động" thì chỉ sáng lên
    this.bellParts.group.position.y = still || r >= 1 ? 0 : r < 0.42 ? 0.55 * Math.sin((r / 0.42) * Math.PI) : r < 0.7 ? 0.2 * Math.sin(((r - 0.42) / 0.28) * Math.PI) : 0;
    // tới lượt bé: cứ gần ba giây chuông khẽ rung một nhịp mời bấm
    const u = (t % 2.8) / 0.9;
    const ring = this.bellTurn && !still && u < 1 ? (1 - u) * (1 - u) : 0;
    this.bellParts.dome.rotation.z = still ? 0 : 0.12 * ring * Math.sin(u * 34) + 0.2 * loud * Math.sin(this.rung * 46);
    this.bellParts.knob.position.y = -0.07 * ring * Math.max(0, Math.cos(u * 12));
  }

  /** Vòm chuông, để nảy khi chạm. */
  get touch() {
    return { cup: this.cupBody, bell: this.bellParts.group, house: this.house.children[0]!, key: this.key.children[0]! };
  }

  dispose() {
    disposeTree(this.world);
    disposeTree(this.near);
    disposeTree(this.annieCup);
    for (const m of [this.paper, this.wood, this.brass, this.bellBrass, this.windowGlow]) m.dispose();
  }
}

/** Quầng nắng sau món treo ở góc màn, hiện khi con trỏ rê tới. */
function cornerHalo(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      uniforms: { uK: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "varying vec2 vUv; uniform float uK; void main() { float d = length(vUv - .5) * 2.; gl_FragColor = vec4(1., .92, .68, uK * .85 * pow(max(0., 1. - d), 1.6)); }",
      transparent: true,
      depthWrite: false, // vẫn so độ sâu: quầng nằm SAU món đồ, không phủ mờ lên nó
    }),
  );
  m.renderOrder = -5;
  m.visible = false;
  return m;
}
function warm(halo: ReturnType<typeof cornerHalo>, x: number, y: number, size: number, k: number) {
  halo.visible = k > 0.01;
  halo.position.set(x, y, -200);
  halo.scale.set(size, size, 1);
  halo.material.uniforms.uK!.value = k;
}

/** Ô vuông quanh một điểm, dùng cho vùng chạm của cốc và chuông. */
export const boxAt = (at: Pt, size: number, pad = 0): Rect => grow({ x: at[0] - size / 2, y: at[1] - size / 2, w: size, h: size }, pad);
