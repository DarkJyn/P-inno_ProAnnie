/**
 * Bài gấp ngôi sao: dải giấy thật (dày, hai mặt hai màu) nằm trên tấm lót nghiêng về phía bé.
 * Mười bước hình của STAR_GUIDE được diễn lần lượt từ `from` tới `to`; mỗi trạng thái dừng khớp với bước hình cùng số.
 */
import * as THREE from "three";
import type { HowtoGuide } from "@/howto/schema";
import { V, canvas, clamp, contact, craft, disposeTree, mix, noiseFill, rbox, ss, Parts } from "../kit";
import type { DeskSet, DeskSetContext, DeskTouchable } from "../set";
import type { DeskShot } from "../types";
import { DemoClock, SLOW_FACTOR, STILL_MS } from "./demo";
import { GlowDot, HelperPair, disposeMaterials, kidScissors, makeMaterials, vivid } from "./props";
import { BAND_ROWS, FLAT_ROWS, LEAN, PENTAGON_R, PITCH, foldPoint, rowsFor, type Crease, type Row, type Vec3 } from "./ribbon";
import { PuffyStar, starMap } from "./star";

type BoardShot = Extract<DeskShot, { type: "board" }>;

/** Bài ngôi sao có đúng mười trạng thái giấy; bài khác thì đi đường vẽ nét. */
export const isStarGuide = (g: HowtoGuide): boolean => g.steps.length === 10 && g.parts.some((p) => p.id === "ngu-giac") && g.parts.some((p) => p.id === "ngoi-sao");

// ---------------------------------------------------------------- trạng thái giấy

/** Bề rộng dải = 1 đơn vị giấy. */
const THICK = 0.034;
const LAYER = THICK + 0.012;
/** Nếp 0 = gập đầu ngắn; 1..3 = nút thắt; 4..5 = quấn; 6 = giấu đuôi. Dải ngắn thì giấy trên màn to, bé dễ nhìn. */
const FOLDS = 7;
const LAST = FOLDS - 1;
const STUB = 0.72;
const at = (j: number) => STUB + j * PITCH;
export const STRIP_LENGTH = at(LAST) + 1.12;
const COUNT_ABOVE = (j: number) => (j === 0 ? 2 : j < 4 ? j : j + 1);
const tight = (j: number) => (COUNT_ABOVE(j) * LAYER) / 2;

/** Tâm ngũ giác lệch khỏi đường giữa dải chừng này (đơn vị giấy). */
const CENTER_OFF = PENTAGON_R * Math.cos(Math.PI / 5) - 0.5;

interface Pose {
  angle: number[];
  radius: number[];
  /** 0 = còn là dải giấy, 1 = đã thành khối ngũ giác. */
  solid: number;
  dents: number[];
}
const PI = Math.PI;
const angles = (done: number, stub: boolean) => Array.from({ length: FOLDS }, (_, j) => (j === 0 ? (stub ? PI : 0) : j <= done ? PI : 0));
const none = [0, 0, 0, 0, 0];
const radii = (loose: number) => Array.from({ length: FOLDS }, (_, j) => (j >= 1 && j <= 3 ? mix(tight(j), 0.3 + 0.02 * j, loose) : tight(j)));

/** Trạng thái giấy sau từng bước hình. */
const POSES: Pose[] = [
  { angle: angles(0, false), radius: radii(1), solid: 0, dents: none },
  { angle: angles(0, false).map((a, j) => (j === 1 ? PI * 1.02 : j === 2 ? PI * 0.62 : a)), radius: radii(1), solid: 0, dents: none },
  // nút còn lỏng: thấy rõ cái vòng và đầu ngắn chui qua
  { angle: angles(3, false).map((a, j) => (j === 3 ? a * 0.72 : j === 1 || j === 2 ? a * 0.94 : a)), radius: radii(1), solid: 0, dents: none },
  { angle: angles(3, false), radius: radii(0), solid: 0, dents: none },
  { angle: angles(3, true), radius: radii(0), solid: 0, dents: none },
  { angle: angles(4, true), radius: radii(0), solid: 0, dents: none },
  { angle: angles(LAST - 1, true), radius: radii(0), solid: 0, dents: none },
  { angle: angles(LAST, true), radius: radii(0), solid: 0, dents: none },
  { angle: angles(LAST, true), radius: radii(0), solid: 1, dents: [1, 0, 0, 0, 0] },
  { angle: angles(LAST, true), radius: radii(0), solid: 1, dents: [1, 1, 1, 1, 1] },
];
/** Thời gian diễn một bước hình, ms (chưa kể nghỉ). Nhiều nếp thì lâu hơn. */
const STEP_MS = [1500, 2600, 2200, 1900, 1700, 2000, 2200, 1900, 1700, 3900];
const REST_MS = 420;

const ease = (u: number) => ss(0, 1, clamp(u));
/** Trạng thái giữa bước k-1 và k: nếp nào phải gấp thì gấp lần lượt từng nếp. */
export function poseAt(k: number, u: number): { pose: Pose; active: number } {
  const b = POSES[k]!;
  if (k === 0 || u >= 1) return { pose: b, active: -1 };
  const a = POSES[k - 1]!;
  const moving = b.angle.flatMap((x, j) => (Math.abs(x - a.angle[j]!) > 0.2 ? [j] : []));
  const n = moving.length || 1;
  const local = (i: number) => ease((u * n - i) / 0.9);
  const angle = b.angle.map((x, j) => {
    const i = moving.indexOf(j);
    return mix(a.angle[j]!, x, i < 0 ? ease(u) : local(i));
  });
  const pressing = b.dents.flatMap((x, i) => (x !== a.dents[i] ? [i] : []));
  const dents = b.dents.map((x, i) => {
    const o = pressing.indexOf(i);
    return o < 0 ? x : mix(a.dents[i]!, x, ease((u * pressing.length - o - 0.12) / 0.8));
  });
  return {
    pose: { angle, radius: b.radius.map((r, j) => mix(a.radius[j]!, r, ease(u))), solid: b.solid, dents },
    active: b.solid ? (pressing[Math.min(pressing.length - 1, Math.floor(u * pressing.length))] ?? -1) : (moving[Math.min(n - 1, Math.floor(u * n))] ?? -1),
  };
}

// ---------------------------------------------------------------- lưới dải giấy

const ACROSS = 6;
const ROW_COUNT = (FOLDS + 1) * (FLAT_ROWS + 1) + FOLDS * (BAND_ROWS - 1);

const PAPER_HEAD = `
varying vec3 vStrip; uniform vec2 uCrease[${FOLDS}]; uniform vec3 uMark; uniform vec3 uFront, uBack, uLine; uniform float uLength;`;
/** Màu hai mặt, nếp gấp đã miết, đường gấp sắp tới (gạch đứt) và viền sẫm mảnh ở mép để các lớp tách nhau. */
const PAPER_COLOR = `
{
  float s = vStrip.x, t = vStrip.y;
  vec3 tone = vStrip.z > .5 ? uFront : uBack;
  float line = 0.;
  for (int i = 0; i < ${FOLDS}; i++) {
    float d = abs(s - uCrease[i].x - uCrease[i].y * t * ${LEAN.toFixed(5)}) * .951;
    float w = fwidth(d);
    line = max(line, smoothstep(.022 + w, .022 - w, d) * .55 * step(-1.5, uCrease[i].y) * step(.0, uCrease[i].x));
  }
  float dm = abs(s - uMark.x - uMark.y * t * ${LEAN.toFixed(5)}) * .951;
  float wm = fwidth(dm), dash = abs(fract(t * 5. + .25) - .5) * 2., wd = fwidth(t * 10.);
  float mark = uMark.z * smoothstep(.034 + wm, .034 - wm, dm) * smoothstep(.36 - wd, .36 + wd, dash);
  float e = min(.5 - abs(t), min(s, uLength - s)), we = fwidth(e);
  float rimLine = smoothstep(.03 + we, .03 - we, e) * .42;
  diffuseColor.rgb *= mix(tone, uLine, max(max(line, rimLine), mark * .9));
}`;

export const PAPER = { front: 0xf47a62, back: 0xffd040, line: 0x7a3d14 };

function paperMaterial(uniforms: Record<string, THREE.IUniform>): THREE.MeshStandardMaterial {
  const m = craft({ vc: false, rough: 0.82, grain: 0.05, bump: 0.001, freq: 9, rim: 0.12 });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aStrip; varying vec3 vStrip;").replace("#include <begin_vertex>", "vStrip = aStrip;\n#include <begin_vertex>");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>${PAPER_HEAD}`).replace("#include <roughnessmap_fragment>", `${PAPER_COLOR}\n#include <roughnessmap_fragment>`);
  };
  m.customProgramCacheKey = () => "desk-strip";
  return vivid(m);
}

/** Dải giấy có bề dày: mặt trên, mặt dưới, bốn mép; cập nhật tại chỗ theo các nếp. */
class Strip {
  readonly mesh: THREE.Mesh;
  readonly creases: Crease[];
  private readonly pos: THREE.BufferAttribute;
  private readonly nor: THREE.BufferAttribute;
  private readonly info: THREE.BufferAttribute;
  private readonly uniforms = {
    uCrease: { value: Array.from({ length: FOLDS }, () => new THREE.Vector2(-99, 0)) },
    uMark: { value: new THREE.Vector3(0, 0, 0) },
    uFront: { value: new THREE.Color(PAPER.front) },
    uBack: { value: new THREE.Color(PAPER.back) },
    uLine: { value: new THREE.Color(PAPER.line) },
    uLength: { value: STRIP_LENGTH },
  };
  private readonly grid = new Float32Array(ROW_COUNT * (ACROSS + 1) * 3);
  private readonly normals = new Float32Array(ROW_COUNT * (ACROSS + 1) * 3);

  constructor() {
    this.creases = Array.from({ length: FOLDS }, (_, j) => ({ at: at(j), lean: (j % 2 ? 1 : -1) * LEAN, angle: 0, radius: tight(j), side: j === 0 ? -1 : 1 }));
    const face = ROW_COUNT * (ACROSS + 1);
    const count = face * 2 + (ROW_COUNT * 2 + (ACROSS + 1) * 2) * 2;
    const g = new THREE.BufferGeometry();
    const make = () => new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.pos = make();
    this.nor = make();
    this.info = make();
    g.setAttribute("position", this.pos);
    g.setAttribute("normal", this.nor);
    g.setAttribute("aStrip", this.info);
    const idx: number[] = [];
    const A = ACROSS + 1;
    for (let r = 0; r + 1 < ROW_COUNT; r++) {
      for (let c = 0; c < ACROSS; c++) {
        const i = r * A + c;
        idx.push(i, i + A, i + 1, i + 1, i + A, i + A + 1);
        const k = i + face;
        idx.push(k, k + 1, k + A, k + 1, k + A + 1, k + A);
      }
    }
    // mép dọc (t = ∓½) rồi hai đầu dải
    const long = face * 2;
    for (let s = 0; s < 2; s++) {
      for (let r = 0; r + 1 < ROW_COUNT; r++) {
        const i = long + (s * ROW_COUNT + r) * 2;
        if (s) idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
        else idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
      }
    }
    const ends = long + ROW_COUNT * 4;
    for (let s = 0; s < 2; s++) {
      for (let c = 0; c < ACROSS; c++) {
        const i = ends + (s * A + c) * 2;
        if (s) idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
        else idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
      }
    }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, paperMaterial(this.uniforms));
    // các lớp giấy cách nhau chưa tới một điểm của bản đồ bóng: nhận bóng sẽ thành sọc, viền sẫm đã đủ tách lớp
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
  }

  /** mark: nếp đang gấp, để vẽ đường gạch đứt trên giấy. */
  fold(pose: Pose, mark: number, markOn: number): void {
    this.creases.forEach((c, j) => {
      c.angle = pose.angle[j]!;
      c.radius = pose.radius[j]!;
      const pressed = c.angle > 0.4 && c.radius < 0.29;
      this.uniforms.uCrease.value[j]!.set(pressed ? c.at : -99, Math.sign(c.lean));
    });
    const m = this.creases[mark];
    this.uniforms.uMark.value.set(m?.at ?? 0, m ? Math.sign(m.lean) : 0, m ? markOn : 0);
    const rows = rowsFor(this.creases, STRIP_LENGTH);
    const A = ACROSS + 1;
    const p: Vec3 = [0, 0, 0];
    rows.forEach((row, r) => {
      for (let c = 0; c < A; c++) this.grid.set(foldPoint(this.creases, row, c / ACROSS - 0.5, 0, p), (r * A + c) * 3);
    });
    // pháp tuyến của mặt giữa: dải là mặt trải phẳng được nên lấy từ hàng kề là chính xác
    const q: Vec3 = [0, 0, 0];
    rows.forEach((row, r) => {
      for (let c = 0; c < A; c++) {
        const i = (r * A + c) * 3;
        foldPoint(this.creases, row, c / ACROSS - 0.5, 0.01, q);
        const n = [q[0] - this.grid[i]!, q[1] - this.grid[i + 1]!, q[2] - this.grid[i + 2]!] as const;
        const l = Math.hypot(...n) || 1;
        this.normals.set([n[0] / l, n[1] / l, n[2] / l], i);
      }
    });
    const face = ROW_COUNT * A;
    const h = THICK / 2;
    const put = (v: number, i: number, up: number, nx: number, ny: number, nz: number, row: Row, t: number, front: number) => {
      const j = i * 3;
      this.pos.setXYZ(v, this.grid[j]! + this.normals[j]! * h * up, this.grid[j + 1]! + this.normals[j + 1]! * h * up, this.grid[j + 2]! + this.normals[j + 2]! * h * up);
      this.nor.setXYZ(v, nx, ny, nz);
      this.info.setXYZ(v, row.at + row.lean * t, t, front);
    };
    rows.forEach((row, r) => {
      for (let c = 0; c < A; c++) {
        const i = r * A + c;
        const [nx, ny, nz] = [this.normals[i * 3]!, this.normals[i * 3 + 1]!, this.normals[i * 3 + 2]!];
        const t = c / ACROSS - 0.5;
        // mặt nằm trên lúc đầu sẽ thành mặt trong: giữ màu sao ở mặt ngoài cùng
        put(i, i, 1, nx, ny, nz, row, t, 1);
        put(i + face, i, -1, -nx, -ny, -nz, row, t, 0);
      }
      for (let s = 0; s < 2; s++) {
        const i = r * A + (s ? ACROSS : 0);
        const o = r * A + (s ? ACROSS - 1 : 1);
        const e = [0, 1, 2].map((k) => this.grid[i * 3 + k]! - this.grid[o * 3 + k]!);
        const l = Math.hypot(e[0]!, e[1]!, e[2]!) || 1;
        const v = face * 2 + (s * ROW_COUNT + r) * 2;
        for (let k = 0; k < 2; k++) put(v + k, i, k ? -1 : 1, e[0]! / l, e[1]! / l, e[2]! / l, row, (s ? 1 : -1) * 0.5, 1 - k);
      }
    });
    for (let s = 0; s < 2; s++) {
      const r = s ? ROW_COUNT - 1 : 0;
      const o = s ? r - 1 : 1;
      for (let c = 0; c < A; c++) {
        const i = r * A + c;
        const e = [0, 1, 2].map((k) => this.grid[i * 3 + k]! - this.grid[(o * A + c) * 3 + k]!);
        const l = Math.hypot(e[0]!, e[1]!, e[2]!) || 1;
        const v = face * 2 + ROW_COUNT * 4 + (s * A + c) * 2;
        for (let k = 0; k < 2; k++) put(v + k, i, k ? -1 : 1, e[0]! / l, e[1]! / l, e[2]! / l, rows[r]!, c / ACROSS - 0.5, 1 - k);
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = this.info.needsUpdate = true;
  }

  /** Điểm giữa của nếp j sau khi các nếp bên phải nó đã gấp. */
  creasePoint(j: number, out: THREE.Vector3): THREE.Vector3 {
    const c = this.creases[j]!;
    const p: Vec3 = [0, 0, 0];
    foldPoint(this.creases, { at: c.at, lean: c.lean, band: j, u: 0.5, next: j + 1 }, 0, 0, p);
    return out.set(...p);
  }
}

// ---------------------------------------------------------------- khung hình của từng trạng thái

interface View {
  /** Tâm nội dung dọc dải và số đơn vị thế giới cho một bề rộng dải. */
  center: number;
  scale: number;
  /** Hạ giấy xuống để ngũ giác (nằm lệch khỏi đường giữa dải) về giữa tấm lót: 0..1. */
  lower: number;
}
function viewOf(k: number, w: number, height: number, turn: number): View {
  // dải nằm chéo thì được dài hơn bề ngang tấm lót
  const width = Math.min(w / Math.cos(turn), turn > 0.1 ? height / Math.sin(turn) : Infinity) - 0.5 * Math.sin(turn);
  const closed = at(LAST) - 0.4;
  const left = [0, at(1) - 0.6, at(1) + 0.2, at(3) - 0.6, at(3) - 0.5, at(4) - 0.45, at(LAST - 1) - 0.45, closed, closed, closed][k]!;
  const right = k >= 7 ? at(LAST) + PITCH + 0.2 : STRIP_LENGTH;
  const most = Math.min(w, height) / (k >= 8 ? 2.3 : 2.5);
  return { center: k >= 7 ? at(LAST) + PITCH / 2 : (left + right) / 2, scale: Math.min(most, width / (right - left)), lower: k >= 7 ? 1 : k === 6 ? 0.6 : 0 };
}

// ---------------------------------------------------------------- bộ cảnh

const PLANS = {
  wide: { mat: [7.7, 4.7], x: -1.55, z: -0.55, lift: 0.5, annie: { at: [3.9, 0, 1.0], yaw: -0.32, scale: 1.0 }, pair: { x: -2.0, z: 2.75, size: 0.88 }, scissors: [0.24, -0.24], pitch: 0.42, turn: 0 },
  tall: { mat: [6.6, 5.2], x: 0, z: -2.6, lift: 0.42, annie: { at: [1.75, 0, 4.6], yaw: -0.24, scale: 0.8 }, pair: { x: -1.5, z: 3.6, size: 0.98 }, scissors: [-0.2, 0.24], pitch: 0.6, turn: 0.5 },
  slim: { mat: [5.9, 5.5], x: 0, z: -2.8, lift: 0.42, annie: { at: [1.35, 0, 5.0], yaw: -0.22, scale: 0.86 }, pair: { x: -1.4, z: 3.8, size: 1.02 }, scissors: [-0.2, 0.24], pitch: 0.6, turn: 0.62 },
} as const;

/** Tấm lót cắt giấy: nền xanh lam sẫm, ô kẻ mảnh, mép bo; đặt trên nêm gỗ. */
function mat(w: number, d: number): THREE.CanvasTexture {
  const px = 1400 / w;
  return canvas(1400, Math.round(d * px), (c) => {
    c.fillStyle = "#3f5f9e";
    c.fillRect(0, 0, 1400, d * px);
    c.strokeStyle = "rgba(222,230,255,.14)";
    c.lineWidth = 2.5;
    const cell = 0.5;
    const nx = Math.floor((w - 0.5) / cell / 2);
    const ny = Math.floor((d - 0.5) / cell / 2);
    c.beginPath();
    for (let i = -nx; i <= nx; i++) {
      c.moveTo((w / 2 + i * cell) * px, (d / 2 - ny * cell) * px);
      c.lineTo((w / 2 + i * cell) * px, (d / 2 + ny * cell) * px);
    }
    for (let i = -ny; i <= ny; i++) {
      c.moveTo((w / 2 - nx * cell) * px, (d / 2 + i * cell) * px);
      c.lineTo((w / 2 + nx * cell) * px, (d / 2 + i * cell) * px);
    }
    c.stroke();
    c.strokeStyle = "rgba(240,246,232,.3)";
    c.lineWidth = 4;
    c.strokeRect((w / 2 - nx * cell) * px, (d / 2 - ny * cell) * px, nx * cell * 2 * px, ny * cell * 2 * px);
    noiseFill(c, 1400, d * px, 3000, 23, 0.03);
  });
}

export function createFolding(shot: BoardShot, ctx: DeskSetContext): DeskSet {
  const plan = PLANS[ctx.layout];
  const [W, D] = plan.mat;
  const m = makeMaterials();
  const group = new THREE.Group();
  const desk = new THREE.Group();
  desk.position.set(plan.x, 0, plan.z);
  group.add(desk);

  // mặt nghiêng: gốc giữa tấm lót, +y theo mặt lót lên trên, +z rời khỏi mặt lót về phía bé
  const slope = new THREE.Group();
  const rise = Math.sin(plan.lift) * D;
  slope.position.set(0, rise / 2 + 0.3, 0);
  slope.rotation.x = -(Math.PI / 2 - plan.lift);
  desk.add(slope);
  new Parts()
    .add(rbox(W + 0.36, D + 0.36, 0.22, 0.1, 5), 0xd39c5f, { p: [0, 0, -0.19] })
    .add(rbox(W + 0.36, 0.2, 0.42, 0.085, 5), 0xdcaa6e, { p: [0, -D / 2 - 0.16, -0.06] })
    .mesh(m.wood, slope);
  const sheet = new THREE.Mesh(rbox(W, D, 0.09, 0.044, 4), craft({ color: 0x335690, vc: false, rough: 0.8, grain: 0.05, bump: 0, rim: 0.12 }));
  sheet.position.z = -0.046;
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, D - 0.12), vivid(craft({ map: mat(W - 0.12, D - 0.12), vc: false, rough: 0.8, grain: 0.04, bump: 0, rim: 0 })));
  top.position.z = 0.0035;
  sheet.castShadow = sheet.receiveShadow = top.receiveShadow = true;
  slope.add(sheet, top);
  // nêm đỡ phía sau
  const back = (D / 2) * Math.cos(plan.lift);
  const legs = new Parts();
  for (const s of [-1, 1]) legs.add(rbox(0.3, rise - 0.2, 0.3, 0.1, 4), 0xb97f46, { p: [s * W * 0.4, (rise - 0.2) / 2, -back + 0.35] });
  for (const s of [-1, 1]) legs.add(rbox(0.3, 0.3, back * 2, 0.1, 4), 0xb97f46, { p: [s * W * 0.4, 0.15, 0] });
  legs.mesh(m.wood, desk);
  contact(desk, [[0, 0, W * 0.62, back * 1.35, 0.6], [0, back + 0.05, W * 0.56, 0.5, 0.6]]);

  /** Khung giấy: gốc ở tâm nhìn, x dọc theo dải. */
  const paper = new THREE.Group();
  paper.position.z = 0.02;
  slope.add(paper);
  const strip = new Strip();
  paper.add(strip.mesh);
  const starMat = vivid(craft({ map: starMap("#ffd040", "#c47a08"), vc: false, rough: 0.6, grain: 0.04, bump: 0.001, rim: 0.3 }));
  const star = new PuffyStar(starMat);
  slope.add(star.mesh);
  const dot = new GlowDot(0.1);
  slope.add(dot.group);

  const pair = new HelperPair(m, plan.pair.size);
  pair.group.position.set(plan.pair.x, 0, plan.pair.z);
  group.add(pair.group);
  // kéo nằm cạnh dải giấy lúc giấy vừa cắt xong, bắt đầu gấp thì cất đi
  const scissors = kidScissors(m);
  scissors.rotation.z = 1.05;
  slope.add(scissors);
  let cut = 0;

  let state = shot;
  let timeline: { from: number; to: number; k: number } | null = null;
  const last = (s: BoardShot) => Math.round(clamp(s.to, 0, POSES.length - 1));
  const first = (s: BoardShot) => Math.round(clamp(s.from, 0, last(s)));
  const clock = new DemoClock((cue) => {
    timeline = null;
    ctx.onDemoEnd(cue);
  });

  function startDemo(cue: number) {
    if (ctx.still) {
      timeline = null;
      clock.start(cue, STILL_MS);
      return;
    }
    const k = state.slow ? SLOW_FACTOR : 1;
    timeline = { from: first(state), to: last(state), k };
    let total = 500;
    for (let i = timeline.from; i <= timeline.to; i++) total += STEP_MS[i]! + REST_MS;
    clock.start(cue, total * k);
  }

  /** Bước hình đang diễn và tiến độ của nó. */
  function now(): { k: number; u: number } {
    if (!timeline) return { k: last(state), u: 1 };
    let ms = clock.elapsed() / timeline.k - 250;
    for (let k = timeline.from; k <= timeline.to; k++) {
      if (ms < STEP_MS[k]!) return { k, u: clamp(ms / STEP_MS[k]!) };
      ms -= STEP_MS[k]! + REST_MS;
      if (ms < 0) return { k, u: 1 };
    }
    return { k: timeline.to, u: 1 };
  }

  /** Bước đầu dải giấy nằm ngang đúng như lời Annie; từ lúc gấp thì nằm chéo cho giấy to hơn trên màn dọc. */
  const turnOf = (k: number) => (k <= 0 ? 0 : plan.turn);

  const spot = V();
  const world = V();
  let shownKey = "";
  function tick(t: number, dt: number) {
    const { k, u } = now();
    const { pose, active } = poseAt(k, u);
    const a = viewOf(Math.max(0, k - 1), W - 0.55, D - 0.7, turnOf(k - 1));
    const b = viewOf(k, W - 0.55, D - 0.7, turnOf(k));
    const go = k === 0 ? 1 : ease(u);
    const scale = mix(a.scale, b.scale, go);
    const turn = mix(turnOf(k - 1), turnOf(k), go);
    paper.rotation.z = turn;
    const center = mix(a.center, b.center, go);
    const lower = mix(a.lower, b.lower, go) * CENTER_OFF;
    // quấn xong thì miết cả xấp: khối ngũ giác liền thay cho chín lớp giấy rời
    const pressed = k === 7 ? ss(0.86, 1, u) : k > 7 ? 1 : 0;
    const solid = pressed > 0;
    const key = `${k}:${u.toFixed(4)}`;
    const busy = timeline !== null && u < 1;
    if (key !== shownKey) {
      shownKey = key;
      strip.mesh.visible = !solid;
      star.mesh.visible = solid;
      if (!solid) strip.fold(pose, active, busy ? 1 - ss(0.75, 1, u) : 0);
      else star.shape({ dents: pose.dents, flat: mix(0.3, 0.2, pressed) });
    }
    paper.scale.setScalar(scale);
    strip.mesh.position.set(-center, -lower, THICK / 2 + 0.004);
    // bước đầu: dải giấy được vuốt phẳng từ cong nhẹ, đưa vào từ phía bé
    const enter = k === 0 && busy ? 1 - ease(u * 1.3) : 0;
    paper.position.y = -enter * 0.9;
    paper.position.z = 0.02 + enter * 0.8;
    const R = PENTAGON_R * scale;
    const puff = pose.dents.reduce((x, y) => x + y, 0) / 5;
    star.mesh.scale.setScalar(R * (1 + 0.12 * puff));
    const settle = k === 7 ? 0 : k === 8 ? ease(u * 2) : 1;
    const spin = turn * (1 - settle);
    // đầu cánh trên vươn cao hơn hai cánh dưới: hạ sao xuống cho nằm gọn trong tấm lót
    const drop = -0.14 * R * puff;
    star.mesh.position.set(0, drop, mix(mix(0.3, 0.2, pressed), 0.5, puff) * R + 0.02);
    const finished = k === 9 && u >= 1;
    if (!ctx.still && finished) {
      star.mesh.position.z += 0.06 + 0.05 * Math.sin(t * 1.8);
      star.mesh.rotation.set(0.05 * Math.sin(t * 1.1), 0.12 * Math.sin(t * 0.9), 0);
    } else star.mesh.rotation.set(0, 0, spin);

    // chấm sáng và ánh mắt Annie đi theo đúng chỗ đang gấp / đang ấn
    let has = false;
    if (busy && active >= 0 && (k > 7 || !solid)) {
      has = true;
      if (k > 7) {
        const e = ((active + 0.5) * Math.PI * 2) / 5;
        const rr = R * (1 + 0.12 * puff) * mix(0.78, 0.6, pose.dents[active]!);
        spot.set(Math.sin(e) * rr, drop + Math.cos(e) * rr, R * 0.42 + 0.12);
      } else {
        strip.creasePoint(active, spot);
        spot.x -= center;
        spot.y -= lower;
        spot.z += 0.22;
        spot.multiplyScalar(scale).applyAxisAngle(V(0, 0, 1), turn);
      }
      dot.group.position.copy(spot);
    }
    dot.tick(has ? 1 : 0, t, dt, ctx.still);
    if (timeline) {
      if (!has) spot.set(0, 0, 0.1);
      slope.localToWorld(world.copy(spot));
      ctx.annie.lookAt(world);
      ctx.annie.pointAt(world);
    } else {
      ctx.annie.pointAt(null);
      ctx.annie.lookAt(state.turn === "child" ? null : slope.localToWorld(world.set(0, 0, 0)));
    }
    pair.tick(state.adult, t, dt, ctx.still);
    const goal = k === 0 ? 1 : 0;
    cut = ctx.still || dt === 0 ? goal : cut + (goal - cut) * (1 - Math.exp(-dt * 7));
    scissors.visible = cut > 0.02;
    scissors.scale.setScalar(Math.max(0.001, cut) * D * 0.13);
    scissors.position.set(W * plan.scissors[0], D * plan.scissors[1], 0.1);
  }

  function update(next: DeskShot): boolean {
    if (next.type !== "board" || !isStarGuide(next.guide)) return false;
    const moved = next.from !== state.from || next.to !== state.to;
    const cue = next.cue !== null && next.cue !== state.cue ? next.cue : null;
    state = next;
    if (moved) {
      clock.stop();
      timeline = null;
    }
    if (cue !== null) startDemo(cue);
    return true;
  }

  if (shot.cue !== null) startDemo(shot.cue);
  tick(0, 0);

  const touch: DeskTouchable = { id: "board", label: "Giấy gấp của Annie", object: desk, tap: { on: "board" } };
  const s = plan.annie;
  return {
    group,
    staging: {
      annie: { at: V(...s.at), yaw: s.yaw, scale: s.scale },
      frame: new THREE.Box3(V(plan.x - W / 2 - 0.2, 0, plan.z - back - 0.1), V(plan.x + W / 2 + 0.2, rise + 0.2, plan.z + back + 0.3)),
      pitch: plan.pitch,
    },
    touchables: () => [touch],
    update,
    tick,
    dispose() {
      clock.stop();
      disposeTree(group);
      disposeMaterials(m);
      starMat.map?.dispose();
      starMat.dispose();
    },
  };
}
