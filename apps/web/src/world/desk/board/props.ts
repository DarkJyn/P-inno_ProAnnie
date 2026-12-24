/** Đồ dùng trong bài: cây sáp, sổ vẽ gáy xoắn, giá gỗ, bàn tay ba mẹ, chấm sáng. */
import * as THREE from "three";
import { capsule, ellipsoid, meshField, smin, type Field } from "../annieParts/sdf";
import { C, Parts, V, canvas, contact, craft, lathe, mix, rbox, ss } from "../kit";
import type { DeskLayout } from "../set";

/**
 * Bài làm là thứ bé phải nhìn vào: giấy và đồ gấp giữ đúng màu đã chọn. Nắng cam và phép nén sáng kiểu phim (ACES) làm
 * giấy ngà thành nâu, vàng thành xỉn; ở đây chỉ lấy ĐỘ SÁNG của nắng và bóng, giữ một phần tư sắc ấm của phòng.
 */
export function vivid(m: THREE.MeshStandardMaterial, gain = 1.12): THREE.MeshStandardMaterial {
  const base = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.toneMapped = false;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `#include <opaque_fragment>
{
  vec3 light = min(gl_FragColor.rgb / max(diffuseColor.rgb, vec3(.03)), vec3(1.4));
  vec3 c = diffuseColor.rgb * mix(vec3(dot(light, vec3(.6, .3, .1))), light, .25) * ${gain.toFixed(3)};
  float peak = max(c.r, max(c.g, c.b));
  gl_FragColor.rgb = peak > .8 ? c * (.8 + .2 * (1. - exp((.8 - peak) / .2))) / peak : c;
}`,
    );
  };
  m.customProgramCacheKey = () => `${key}+vivid${gain}`;
  return m;
}

export const makeMaterials = () => ({
  wood: craft({ rough: 0.58, grain: 0.16, freq: 5, rim: 0.28 }),
  paint: craft({ rough: 0.4, grain: 0.05, bump: 0.002, rim: 0.3 }),
  card: vivid(craft({ rough: 0.9, grain: 0.05, bump: 0.002, rim: 0.14 })),
  cloth: craft({ rough: 0.95, grain: 0.16, freq: 16, bump: 0.004, rim: 0.4 }),
  metal: craft({ rough: 0.3, metal: 0.72, grain: 0, bump: 0, rim: 0.4, rimColor: 0xffc070, env: 1.7, emissive: 0x5b3408, emissiveIntensity: 0.3 }),
  skin: craft({ rough: 0.62, grain: 0.03, bump: 0, rim: 0.42, rimColor: 0xffb08a }),
});
export type Materials = ReturnType<typeof makeMaterials>;
export const disposeMaterials = (m: Materials) => Object.values(m).forEach((x) => x.dispose());

// ---------------------------------------------------------------- cây sáp

export const CRAYON = { length: 2.35, radius: 0.19 };

/** Cây sáp: mũi (đã mòn tròn) ở gốc toạ độ, thân hướng +y. */
export function crayonStick(m: Materials, color: number = C.coral, length = CRAYON.length, r = CRAYON.radius): THREE.Group {
  const g = new THREE.Group();
  const seg = 40;
  const cone = 0.56;
  const end = length;
  const wax = lathe(
    [[0.0001, 0], [0.035, 0.006], [0.06, 0.03], [r * 0.6, cone - 0.12], [r * 0.7, cone - 0.03], [r * 0.93, cone], [r * 0.97, cone + 0.03], [r * 0.97, end - 0.05], [r * 0.93, end - 0.012], [r * 0.84, end], [0.0001, end]],
    seg,
    false,
  );
  const tone = new THREE.Color(color);
  const deep = tone.clone().multiplyScalar(0.8);
  new Parts().add(wax, (p) => tone.clone().lerp(deep, ss(0.09, 0, p.y) * 0.7)).mesh(m.paint, g);
  // vỏ giấy quấn: hai mép dày thật, dải sóng sẫm ở hai đầu nhãn
  const y0 = cone + 0.13;
  const y1 = end - 0.16;
  const R = r * 1.03;
  const paper = tone.clone().lerp(new THREE.Color(0xfff1d8), 0.86);
  const band = new THREE.Color(0x4a2a26);
  const label = lathe([[r * 0.95, y0], [R, y0 + 0.008], [R, y1 - 0.008], [r * 0.95, y1]], seg, false);
  new Parts().add(label, () => paper).mesh(m.card, g);
  const stripes = new Parts();
  for (const [at, h] of [[y0 + 0.14, 0.075], [y0 + 0.26, 0.03], [y1 - 0.14, 0.075], [y1 - 0.26, 0.03]] as const) {
    stripes.add(lathe([[R, at - h / 2 - 0.004], [R + 0.006, at - h / 2], [R + 0.006, at + h / 2], [R, at + h / 2 + 0.004]], seg, false), () => band);
  }
  stripes.mesh(m.card, g, false);
  return g;
}

// ---------------------------------------------------------------- sổ và giá

export interface Sketchbook {
  /** Gốc ở mép dưới sổ, trên thanh đỡ; +y theo mặt giấy, +z hướng ra bé. */
  board: THREE.Group;
  group: THREE.Group;
  /** Trang giấy treo ở đây: gốc giữa mép trên trang. */
  hang: THREE.Vector3;
  holes: number[];
}

export const LEAN = 0.2;

/** Tờ bìa mỏng bo góc trong mặt phẳng xy, đáy ở y = 0, dày `d`. */
function roundedSheet(w: number, h: number, r: number, d: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const b = 0.004;
  const [x, y0, y1] = [w / 2 - b, b, h - b];
  s.moveTo(-x + r, y0);
  s.lineTo(x - r, y0);
  s.absarc(x - r, y0 + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y1 - r);
  s.absarc(x - r, y1 - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y1);
  s.absarc(-x + r, y1 - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, y0 + r);
  s.absarc(-x + r, y0 + r, r, Math.PI, Math.PI * 1.5);
  return new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 8 });
}

export function holesFor(width: number): number[] {
  const n = Math.round(width / 0.47);
  return Array.from({ length: n }, (_, i) => mix(-width / 2 + 0.28, width / 2 - 0.28, i / (n - 1)));
}

/** legs: chiều cao chân giá (0 = đứng thẳng trên mặt bàn). */
export function sketchbook(m: Materials, W: number, H: number, legs: number): Sketchbook {
  const group = new THREE.Group();
  const board = new THREE.Group();
  const foot = legs + 0.3;
  board.position.set(0, foot, 0);
  board.rotation.x = -LEAN;
  group.add(board);
  // bìa vải và chồng giấy: từng tờ lệch nhau một chút nên thấy được mép giấy
  new Parts().add(rbox(W + 0.3, H + 0.34, 0.13, 0.06, 5), 0x2f5f6b, { p: [0, H / 2 + 0.05, -0.18] }).mesh(m.cloth, board);
  const sheets = new Parts();
  const leaf = roundedSheet(W, H, 0.1, 0.016);
  for (let i = 0; i < 6; i++) {
    const tint = [0xe6d6b6, 0xf4e8cf][i % 2]!;
    sheets.add(leaf, tint, { p: [0.009 * (5 - i), -0.009 * (5 - i), -0.108 + i * 0.02] });
  }
  sheets.mesh(m.card, board);
  const holes = holesFor(W);
  const coils = new Parts();
  for (const x of holes) coils.add(new THREE.TorusGeometry(0.165, 0.026, 10, 30), 0xe9c98a, { p: [x, H + 0.02, -0.075], r: [0, Math.PI / 2 + 0.14, 0] });
  coils.mesh(m.metal, board);

  // thanh đỡ có rãnh nằm bút, cùng nghiêng với sổ
  const ledge = new Parts();
  ledge.add(rbox(W + 0.72, 0.2, 0.86, 0.085, 5), 0xd39c5f, { p: [0, -0.16, 0.18] });
  ledge.add(rbox(W + 0.72, 0.2, 0.15, 0.07, 5), 0xdcaa6e, { p: [0, -0.05, 0.56] });
  ledge.mesh(m.wood, board);
  // chân giá
  const frame = new Parts();
  if (legs > 0.2) {
    const span = W * 0.33;
    const long = legs + H + 0.55;
    for (const s of [-1, 1]) frame.add(rbox(0.26, long / Math.cos(LEAN), 0.2, 0.08, 4), 0xc48a4f, { p: [s * span, (long / 2 - legs) * 1.0, -0.36], r: [0, 0, -s * 0.035] });
    frame.add(rbox(span * 2.1, 0.24, 0.16, 0.07, 4), 0xb97f46, { p: [0, -legs * 0.5, -0.33] });
    const legsMesh = frame.mesh(m.wood, board);
    legsMesh.position.y = 0;
    new Parts().add(rbox(0.24, legs + H * 0.8, 0.18, 0.08, 4), 0xa86f3c, { p: [0, (legs + H * 0.74) / 2, -2.02], r: [0.24, 0, 0] }).mesh(m.wood, group);
    contact(group, [[-span * 1.05, 0.1, 0.42, 0.42, 0.6], [span * 1.05, 0.1, 0.42, 0.42, 0.6], [0, -2.6, 0.4, 0.4, 0.45], [0, -0.6, W * 0.5, 1.4, 0.3]]);
  } else {
    frame.add(rbox(1.5, H * 0.78, 0.16, 0.07, 4), 0xb98450, { p: [0, H * 0.35, -1.42], r: [0.24, 0, 0] });
    for (const s of [-1, 1]) frame.add(rbox(0.36, 0.16, 1.5, 0.07, 4), 0xb97f46, { p: [s * W * 0.36, 0.08, -0.32] });
    frame.mesh(m.wood, group);
    contact(group, [[0, -0.65, W * 0.66, 1.5, 0.55], [0, 0.32, W * 0.6, 0.5, 0.62]]);
  }
  return { group, board, hang: V(0, H, 0.012), holes };
}

// ---------------------------------------------------------------- bàn tay ba mẹ

/** Bàn tay người lớn úp nhẹ, các ngón hướng -z, cổ tay áo len chạy về +z (khuất sau mép bàn). Gốc ở lòng bàn tay. */
export function grownUpHand(m: Materials, sleeve = 7, tilt = 0): THREE.Group {
  const g = new THREE.Group();
  const fingers: [number, number, number, number][] = [
    [-0.33, -1.0, 0.13, 0.35],
    [-0.115, -1.16, 0.14, 0.4],
    [0.115, -1.1, 0.138, 0.39],
    [0.33, -0.88, 0.122, 0.33],
  ];
  const hand: Field = (x, y, z) => {
    let d = ellipsoid(x, y - 0.26, z - 0.06, 0.52, 0.2, 0.62);
    for (const [fx, tip, r, up] of fingers) {
      const root: [number, number, number] = [fx * 0.98, 0.28, -0.32];
      const knuckle: [number, number, number] = [fx * 1.1, up, (tip - 0.32) / 2];
      const a = capsule(x, y, z, root, knuckle, r * 1.12, r * 1.04);
      const b = capsule(x, y, z, knuckle, [fx * 1.16, r * 0.98, tip], r * 1.04, r * 0.94);
      d = smin(d, smin(a, b, 0.05), 0.1);
    }
    // bên trái màn hình là ngón cái: khép nhẹ, trỏ chếch lên trước
    const t1 = capsule(x, y, z, [-0.36, 0.24, 0.26], [-0.7, 0.22, -0.1], 0.19, 0.16);
    const t2 = capsule(x, y, z, [-0.7, 0.22, -0.1], [-0.72, 0.15, -0.46], 0.16, 0.135);
    d = smin(d, smin(t1, t2, 0.08), 0.16);
    return smin(d, capsule(x, y, z, [0, 0.3, 0.4], [0, 0.42, 1.3], 0.33, 0.32), 0.24);
  };
  const skin = meshField(hand, { min: [-1, -0.05, -1.45], max: [0.72, 0.85, 1.3], cell: 0.05 });
  const base = new THREE.Color(0xf2b48f);
  const warm = new THREE.Color(0xe58f73);
  const nailAt = fingers.map(([fx, tip]) => V(fx * 1.16, 0.2, tip - 0.02));
  new Parts()
    .add(skin, (p) => {
      let k = 0.35 * ss(-0.45, -1.1, p.z);
      for (const n of nailAt) k += 0.25 * ss(0.22, 0.05, p.distanceTo(n));
      return base.clone().lerp(warm, Math.min(0.55, k));
    })
    .mesh(m.skin, g);
  const nails = new Parts();
  for (const [fx, tip, r] of fingers) nails.add(new THREE.SphereGeometry(1, 18, 12), 0xffdcca, { p: [fx * 1.155, r * 1.78, tip + 0.035], r: [-0.42, 0, 0], s: [r * 0.56, r * 0.2, r * 0.7] });
  nails.mesh(m.paint, g, false);
  // cổ tay áo len gân và ống tay
  const cuff = new THREE.CylinderGeometry(0.5, 0.47, 0.62, 72, 6, false);
  const ribs = cuff.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < ribs.count; i++) {
    const a = Math.atan2(ribs.getZ(i), ribs.getX(i));
    const q = Math.hypot(ribs.getX(i), ribs.getZ(i));
    if (q < 0.1) continue;
    const roll = 1 - 0.1 * Math.pow(Math.abs(ribs.getY(i)) / 0.31, 6);
    const k = roll * (1 + 0.035 * Math.cos(a * 18));
    ribs.setX(i, ribs.getX(i) * k);
    ribs.setZ(i, ribs.getZ(i) * k);
  }
  cuff.computeVertexNormals();
  new Parts()
    .add(cuff, 0xf6e7ca, { p: [0, 0.5, 1.22], r: [Math.PI / 2 - 0.08, 0, 0] })
    .mesh(m.cloth, g);
  // bàn tay nghiêng theo tấm lót (`tilt`) thì ống tay gập lại ở cổ tay để nằm dọc mặt bàn, không chìm xuống gỗ
  const arm = new THREE.Group();
  arm.position.set(0, 0.6, 1.72);
  arm.rotation.x = -tilt;
  g.add(arm);
  new Parts().add(new THREE.CapsuleGeometry(0.56, sleeve, 8, 36), 0x6f8f5a, { p: [0, 0, sleeve / 2], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.92] }).mesh(m.cloth, arm);
  return g;
}

// ---------------------------------------------------------------- chấm sáng

/** Chấm sáng "bắt đầu ở đây": một hạt vàng có quầng, nằm sát mặt giấy (mặt hướng +z). */
export class GlowDot {
  readonly group = new THREE.Group();
  private readonly halo: THREE.MeshBasicMaterial;
  private readonly core: THREE.MeshBasicMaterial;
  private shown = 0;

  constructor(radius = 0.115) {
    const soft = canvas(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(255,190,50,.95)");
      g.addColorStop(0.35, "rgba(255,190,60,.55)");
      g.addColorStop(1, "rgba(255,190,70,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    });
    this.halo = new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, toneMapped: false });
    this.core = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, depthWrite: false, toneMapped: false });
    const a = new THREE.Mesh(new THREE.PlaneGeometry(radius * 6.4, radius * 6.4), this.halo);
    const rim = new THREE.Mesh(new THREE.CircleGeometry(radius * 1.24, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, toneMapped: false }));
    const b = new THREE.Mesh(new THREE.CircleGeometry(radius, 40), this.core);
    [a, rim, b].forEach((x, i) => {
      x.position.z = 0.002 * i;
      x.renderOrder = 3 + i;
      x.userData.ghost = true;
      this.group.add(x);
    });
    this.group.visible = false;
  }

  /** k: 0 = tắt, 1 = sáng. */
  tick(k: number, t: number, dt: number, still: boolean): void {
    this.shown = still ? k : this.shown + (k - this.shown) * (1 - Math.exp(-dt * 12));
    this.group.visible = this.shown > 0.02;
    const pulse = still ? 1 : 1 + 0.12 * Math.sin(t * 5);
    this.group.scale.setScalar(Math.max(0.001, this.shown) * pulse);
  }
}

/** Cỡ sổ và chỗ đứng theo khổ màn hình. */
export interface BoardPlan {
  page: [number, number];
  book: { x: number; z: number; legs: number };
  annie: { at: [number, number, number]; yaw: number; scale: number };
  pitch: number;
}
export const BOARD_PLANS: Record<DeskLayout, BoardPlan> = {
  // Annie đứng bên phải: nắng tới từ trái nên bóng của Annie không bao giờ đổ lên trang
  wide: { page: [6.2, 5.2], book: { x: -1.75, z: 0, legs: 0 }, annie: { at: [3.55, 0, 0.7], yaw: -0.3, scale: 1.02 }, pitch: 0.2 },
  tall: { page: [5.7, 5.0], book: { x: 0, z: 0, legs: 2.5 }, annie: { at: [1.75, 0, 4.7], yaw: -0.22, scale: 0.84 }, pitch: 0.3 },
  slim: { page: [5.2, 4.9], book: { x: 0, z: 0, legs: 2.9 }, annie: { at: [1.4, 0, 5.0], yaw: -0.2, scale: 0.88 }, pitch: 0.3 },
};
