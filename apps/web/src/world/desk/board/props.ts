/** Đồ dùng trong bài: cây sáp, sổ vẽ gáy xoắn, giá gỗ, kéo, đôi búp bê "ba mẹ giúp bé", chấm sáng. */
import * as THREE from "three";
import { C, Parts, V, canvas, contact, craft, lathe, mix, rbox, ss } from "../kit";
import type { DeskLayout } from "../set";

/**
 * Bài làm là thứ bé phải nhìn vào: giấy và đồ gấp giữ đúng màu đã chọn. Nắng cam và phép nén sáng kiểu phim (ACES) làm
 * giấy ngà thành nâu, vàng thành xỉn; ở đây chỉ lấy ĐỘ SÁNG của nắng và bóng, giữ một phần tư sắc ấm của phòng.
 * Độ sáng còn được nén lại: phòng dịu tối khi tới lượt bé thì giấy vẫn trắng, bóng đổ vẫn thấy.
 * round: vật tròn (cây sáp). Nén như giấy thì thân tròn trông như miếng dán, nên giữ độ sáng gần thật, thêm mặt dưới sẫm
 * và một vệt bóng mềm phía trên theo hướng nắng.
 */
export function vivid(m: THREE.MeshStandardMaterial, gain = 1.12, round = false): THREE.MeshStandardMaterial {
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
  float lit = max(dot(light, vec3(.6, .3, .1)), .001);
  vec3 c = diffuseColor.rgb * mix(vec3(1.), light / lit, .25) * pow(lit, ${round ? "0.9" : "0.5"}) * ${gain.toFixed(3)};
  float peak = max(c.r, max(c.g, c.b));
  gl_FragColor.rgb = peak > .8 ? c * (.8 + .2 * (1. - exp((.8 - peak) / .2))) / peak : c;${round ? ROUND : ""}
}`,
    );
  };
  m.customProgramCacheKey = () => `${key}+vivid${gain}${round ? "+round" : ""}`;
  return m;
}

/** `normal` là pháp tuyến theo mắt nhìn: nắng tới từ phía trên, hơi lệch trái. */
const ROUND = `
  float sun = dot(normal, vec3(-.2, .76, .618));
  gl_FragColor.rgb *= mix(.6, 1., smoothstep(-.75, .45, sun));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1., .93, .84), .34 * smoothstep(.86, 1., sun));`;

export const makeMaterials = () => ({
  wood: craft({ rough: 0.58, grain: 0.16, freq: 5, rim: 0.28 }),
  paint: craft({ rough: 0.4, grain: 0.05, bump: 0.002, rim: 0.3 }),
  card: vivid(craft({ rough: 0.9, grain: 0.05, bump: 0.002, rim: 0.14 })),
  cloth: craft({ rough: 0.95, grain: 0.16, freq: 16, bump: 0.004, rim: 0.4 }),
  metal: craft({ rough: 0.3, metal: 0.72, grain: 0, bump: 0, rim: 0.4, rimColor: 0xffc070, env: 1.7, emissive: 0x5b3408, emissiveIntensity: 0.3 }),
  wax: vivid(craft({ rough: 0.45, grain: 0.04, bump: 0.001, rim: 0.2 }), 1.02, true),
  /** Vỏ giấy của cây sáp: cùng độ khối với sáp bên trong. */
  wrap: vivid(craft({ rough: 0.7, grain: 0.04, bump: 0.001, rim: 0.14 }), 1.06, true),
});
export type Materials = ReturnType<typeof makeMaterials>;
export const disposeMaterials = (m: Materials) => Object.values(m).forEach((x) => x.dispose());

// ---------------------------------------------------------------- cây sáp

/** Màu sáp của bài vẽ: cây bút, vỏ bút và nét vẽ ra cùng một màu đỏ. */
export const WAX = 0xe2301c;
export const CRAYON = { length: 2.35, radius: 0.19 };

/** Cây sáp: mũi (đã mòn tròn) ở gốc toạ độ, thân hướng +y. */
export function crayonStick(m: Materials, color: number = WAX, length = CRAYON.length, r = CRAYON.radius): THREE.Group {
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
  new Parts().add(wax, (p) => tone.clone().lerp(deep, ss(0.09, 0, p.y) * 0.7)).mesh(m.wax, g);
  // vỏ giấy quấn: hai mép dày thật, dải sóng sẫm ở hai đầu nhãn
  const y0 = cone + 0.13;
  const y1 = end - 0.16;
  const R = r * 1.03;
  const paper = tone.clone().lerp(new THREE.Color(0xffd9c4), 0.1);
  const band = new THREE.Color(0xfff1dc);
  const label = lathe([[r * 0.95, y0], [R, y0 + 0.008], [R, y1 - 0.008], [r * 0.95, y1]], seg, false);
  new Parts().add(label, () => paper).mesh(m.wrap, g);
  const stripes = new Parts();
  for (const [at, h] of [[y0 + 0.14, 0.075], [y0 + 0.26, 0.03], [y1 - 0.14, 0.075], [y1 - 0.26, 0.03]] as const) {
    stripes.add(lathe([[R, at - h / 2 - 0.004], [R + 0.006, at - h / 2], [R + 0.006, at + h / 2], [R, at + h / 2 + 0.004]], seg, false), () => band);
  }
  stripes.mesh(m.wrap, g, false);
  return g;
}

// ---------------------------------------------------------------- sổ và giá

export interface Sketchbook {
  /** Gốc ở mép dưới sổ, trên thanh đỡ; +y theo mặt giấy, +z hướng ra bé. */
  board: THREE.Group;
  group: THREE.Group;
  /** Trang giấy treo ở đây: gốc giữa mép trên trang. */
  hang: THREE.Vector3;
  /** Khay để bút: mặt khay là y = 0, nằm ngang so với mặt bàn, z = 0 là chân trang giấy. */
  tray: THREE.Group;
  holes: number[];
}

export const LEAN = 0.2;
/** Mép trước của khay bút, tính từ chân sổ. */
export const TRAY_FRONT = 0.78;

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

  // khay để bút nằm ngang (sổ ngả, khay thì không): từ chỗ bé ngồi thấy được mặt khay, bút nằm trọn trên đó.
  // Gờ trước chỉ là một đường gỗ tròn thấp, không che thân bút.
  const tray = new THREE.Group();
  tray.position.set(0, -0.06, 0);
  tray.rotation.x = LEAN;
  board.add(tray);
  const ledge = new Parts();
  ledge.add(rbox(W + 0.72, 0.2, 1.02, 0.085, 5), 0xd39c5f, { p: [0, -0.1, 0.26] });
  ledge.add(rbox(W + 0.6, 0.09, 0.09, 0.044, 5), 0xdcaa6e, { p: [0, 0.005, 0.69] });
  ledge.mesh(m.wood, tray);
  // chân giá
  const frame = new Parts();
  if (legs > 0.2) {
    const span = W * 0.33;
    // trục hai chân trước nằm sau mặt sổ một đoạn và ngả theo sổ; chân cắm quá mặt bàn một chút để không hở khe
    const axis = -0.36;
    const crown = H + 0.55;
    const ground = -(foot + axis * Math.sin(LEAN)) / Math.cos(LEAN);
    const sole = ground - 0.16;
    const splay = 0.035;
    for (const s of [-1, 1]) frame.add(rbox(0.26, crown - sole, 0.2, 0.08, 4), 0xc48a4f, { p: [s * span, (crown + sole) / 2, axis], r: [0, 0, -s * splay] });
    /** Chỗ chân chạm bàn, để đặt bóng đúng dưới chân. */
    const footX = span - ((crown + sole) / 2 - ground) * splay;
    const footZ = axis * Math.cos(LEAN) - ground * Math.sin(LEAN);
    frame.add(rbox(span * 2.1, 0.24, 0.16, 0.07, 4), 0xb97f46, { p: [0, -legs * 0.5, -0.33] });
    const legsMesh = frame.mesh(m.wood, board);
    legsMesh.position.y = 0;
    new Parts().add(rbox(0.24, legs + H * 0.8, 0.18, 0.08, 4), 0xa86f3c, { p: [0, (legs + H * 0.74) / 2, -2.02], r: [0.24, 0, 0] }).mesh(m.wood, group);
    const feet = [-footX, footX].flatMap((x): [number, number, number, number, number][] => [[x, footZ, 0.26, 0.24, 0.75], [x + 0.06, footZ, 0.46, 0.4, 0.5]]);
    contact(group, [...feet, [0, -2.72, 0.4, 0.4, 0.45], [0, -0.6, W * 0.5, 1.4, 0.3]]);
  } else {
    frame.add(rbox(1.5, H * 0.78, 0.16, 0.07, 4), 0xb98450, { p: [0, H * 0.35, -1.42], r: [0.24, 0, 0] });
    for (const s of [-1, 1]) frame.add(rbox(0.36, 0.16, 1.5, 0.07, 4), 0xb97f46, { p: [s * W * 0.36, 0.08, -0.32] });
    frame.mesh(m.wood, group);
    contact(group, [[0, -0.65, W * 0.66, 1.5, 0.55], [0, 0.42, W * 0.62, 0.62, 0.8]]);
  }
  return { group, board, hang: V(0, H, 0.012), tray, holes };
}

/**
 * Hộp bao sổ, giá và khay, gốc ở chân sổ. Lúc vẽ và lúc khoe tranh dùng chung, để máy quay không xê dịch;
 * kể cả khay để chuông và cốc không đứng lên nó, kể cả mép trên ngả ra sau để vật treo góc màn không chạm sổ.
 */
export function sketchbookBox(W: number, H: number, legs: number): THREE.Box3 {
  const half = W / 2 + 0.38;
  return new THREE.Box3(V(-half, 0, -H * Math.sin(LEAN)), V(half, legs + 0.3 + (H + 0.25) * Math.cos(LEAN), TRAY_FRONT));
}

// ---------------------------------------------------------------- ba mẹ giúp bé

/** Một búp bê gỗ: thân tròn trịa, mặt cười. Chân ở gốc toạ độ, mặt hướng +z, cao khoảng 1,6 đơn vị khi `k` = 1. */
function pegDoll(parts: Parts, x: number, z: number, k: number, cloth: number, hair: number, bun: boolean): void {
  const at = (px: number, py: number, pz: number) => V(x + px * k, py * k, z + pz * k);
  const add = (g: THREE.BufferGeometry, color: number, p: THREE.Vector3, s: [number, number, number] = [1, 1, 1], r: [number, number, number] = [0, 0, 0]) =>
    parts.add(g, color, { p: [p.x, p.y, p.z], s: [s[0] * k, s[1] * k, s[2] * k], r });
  add(lathe([[0.0001, 0], [0.34, 0], [0.4, 0.04], [0.42, 0.14], [0.39, 0.42], [0.3, 0.7], [0.2, 0.9], [0.0001, 0.95]], 32, true, 3), cloth, at(0, 0, 0));
  add(new THREE.SphereGeometry(0.38, 30, 20), 0xffd3b0, at(0, 1.17, 0.02), [1, 0.96, 0.96]);
  // mái tóc là khối tròn lệch ra sau: chân tóc tự thành một đường cong liền
  add(new THREE.SphereGeometry(0.41, 32, 20), hair, at(0, 1.3, -0.13), [1.02, 0.96, 1]);
  if (bun) add(new THREE.SphereGeometry(0.17, 22, 14), hair, at(0, 1.74, -0.16));
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.043, 12, 8), 0x3a2420, at(s * 0.13, 1.2, 0.372), [1, 1.25, 0.6]);
    add(new THREE.SphereGeometry(0.06, 12, 8), 0xf59c86, at(s * 0.215, 1.1, 0.315), [1, 0.7, 0.4], [0, s * 0.6, 0]);
  }
  add(new THREE.TorusGeometry(0.075, 0.016, 6, 12, Math.PI * 0.8), 0xa8483c, at(0, 1.13, 0.385), [1, 1, 1], [0.15, 0, Math.PI * 1.1]);
}

/**
 * Dấu hiệu "bước này làm cùng ba mẹ": hai búp bê gỗ, người lớn nắm tay em bé. Nhỏ, trọn vẹn trong hình,
 * đứng ở khoảng bàn trống nên không che bài. Hiện ra bằng một cú nhún.
 */
export class HelperPair {
  readonly group = new THREE.Group();
  private readonly dolls = new THREE.Group();
  private shown = 0;

  constructor(m: Materials, private readonly size = 1) {
    const parts = new Parts();
    pegDoll(parts, -0.36, 0, 1, 0x5f9a86, 0x5a3426, true);
    pegDoll(parts, 0.48, 0.1, 0.64, 0xf2b63c, 0x7a4630, false);
    const arms = new THREE.CatmullRomCurve3([V(-0.1, 0.68, 0.12), V(0.05, 0.47, 0.26), V(0.17, 0.37, 0.3), V(0.27, 0.42, 0.26), V(0.34, 0.47, 0.18)]);
    parts.add(new THREE.TubeGeometry(arms, 18, 0.062, 10, false), 0xffd3b0);
    parts.add(new THREE.SphereGeometry(0.092, 14, 10), 0xffd3b0, { p: [0.17, 0.37, 0.3] });
    parts.mesh(m.paint, this.dolls);
    this.group.add(this.dolls);
    contact(this.group, [[-0.36, 0.02, 0.62, 0.56, 0.6], [0.48, 0.12, 0.44, 0.4, 0.55]]);
    this.group.visible = false;
  }

  tick(on: boolean, t: number, dt: number, still: boolean): void {
    const goal = on ? 1 : 0;
    this.shown = still ? goal : this.shown + (goal - this.shown) * (1 - Math.exp(-dt * 6));
    if (on && this.shown > 0.995) this.shown = 1;
    this.group.visible = this.shown > 0.02;
    if (!this.group.visible) return;
    const pop = this.shown + 0.28 * Math.sin(Math.PI * this.shown) * (on ? this.shown : 0);
    this.group.scale.setScalar(this.size * Math.max(0.001, pop));
    this.dolls.rotation.z = still ? 0 : 0.03 * Math.sin(t * 1.5);
  }
}

// ---------------------------------------------------------------- kéo

/** Kéo tròn đầu của bé, đang mở; nằm trong mặt phẳng xy, mũi hướng +y, chốt ở gốc. */
export function kidScissors(m: Materials): THREE.Group {
  const kit = new THREE.Group();
  const metal = new Parts();
  const grip = new Parts();
  for (const s of [-1, 1]) {
    const a = s * 0.2;
    const blade = new THREE.Shape();
    blade.moveTo(-0.04 * s, -0.2);
    blade.lineTo(0.17 * s, -0.12);
    blade.lineTo(0.15 * s, 1.72);
    blade.quadraticCurveTo(0.1 * s, 1.95, -0.02 * s, 1.88);
    blade.lineTo(-0.05 * s, 1.7);
    blade.closePath();
    const e = new THREE.ExtrudeGeometry(blade, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.018, bevelSegments: 3, curveSegments: 12 });
    metal.add(e, 0xe4e6e6, { p: [0, 0, s * 0.05], r: [0, 0, a] });
    const ring = new THREE.TorusGeometry(0.42, 0.125, 12, 40);
    const cx = -Math.sin(a) * -1.18 - s * 0.32;
    grip.add(ring, s > 0 ? C.coral : 0xd94f3a, { p: [cx, -1.2, s * 0.05 + 0.02], s: [0.86, 1.12, 1], r: [0, 0, a * 1.2] });
    grip.add(new THREE.CapsuleGeometry(0.115, 0.62, 8, 20), s > 0 ? C.coral : 0xd94f3a, { p: [Math.sin(a) * 0.4 - s * 0.02, -0.46, s * 0.05 + 0.02], r: [0, 0, a * 1.5] });
  }
  metal.add(lathe([[0.13, -0.16], [0.13, 0.14], [0.1, 0.17], [0.0001, 0.18]], 28, false), 0xe9c98a, { r: [Math.PI / 2, 0, 0], p: [0, 0, 0.06] });
  metal.mesh(m.metal, kit);
  grip.mesh(m.paint, kit);
  return kit;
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
  tall: { page: [6.7, 5.1], book: { x: 0, z: 0, legs: 1.9 }, annie: { at: [1.95, 0, 3.4], yaw: -0.22, scale: 0.68 }, pitch: 0.3 },
  slim: { page: [5.8, 5.2], book: { x: 0, z: 0, legs: 1.9 }, annie: { at: [1.5, 0, 3.4], yaw: -0.2, scale: 0.68 }, pitch: 0.3 },
};
