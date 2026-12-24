/**
 * Trang giấy vẽ được. Nét không vẽ bằng canvas mà bằng TRƯỜNG KHOẢNG CÁCH trên GPU: mỗi đoạn nét là một viên nang,
 * hợp lại bằng phép trộn MAX vào một texture nhỏ; shader của trang dựng lại mép nét đúng một điểm ảnh ở mọi độ nét màn hình.
 * Đầu nét và góc luôn tròn, nét không đứt; hạt sáp chỉ nằm trong lòng nét.
 */
import * as THREE from "three";
import { canvas, craft, noiseFill, rng, ss } from "../kit";
import { WAX, vivid } from "./props";
import type { Box, InkStroke, Pt } from "./strokes";

/** Trường được lưu trong khoảng ± chừng này (đơn vị thế giới) quanh mép nét. */
const SPREAD = 0.075;
const NEW_R = 0.092;
const OLD_R = 0.056;
const FIELD_PX = 1024;
/** Lề của mọi bức tranh trên trang: hai bên và dưới, phía trên (chừa lỗ gáy xoắn). */
export const PAGE_MARGIN = 0.48;
export const PAGE_TOP = 0.56;

const DAB_VERTEX = `
attribute vec4 aSeg; attribute vec4 aInfo; // aInfo: nửa bề rộng, 1 = nét mới, độ dài tới đầu đoạn, tới cuối đoạn
uniform vec2 uSize; uniform float uDrawn;
varying vec2 vP; varying vec4 vSeg; varying vec2 vInfo;
void main() {
  float k = aInfo.y > .5 ? clamp((uDrawn - aInfo.z) / max(1e-5, aInfo.w - aInfo.z), 0., 1.) : 1.;
  bool hide = aInfo.y > .5 && uDrawn <= aInfo.z;
  vec2 b = mix(aSeg.xy, aSeg.zw, k);
  vec2 lo = min(aSeg.xy, b) - aInfo.x - ${SPREAD.toFixed(3)};
  vec2 hi = max(aSeg.xy, b) + aInfo.x + ${SPREAD.toFixed(3)};
  vP = mix(lo, hi, position.xy);
  vSeg = vec4(aSeg.xy, b);
  vInfo = aInfo.xy;
  gl_Position = hide ? vec4(2., 2., 2., 1.) : vec4(vP / uSize * 2. - 1., 0., 1.);
}`;

const DAB_FRAGMENT = `
varying vec2 vP; varying vec4 vSeg; varying vec2 vInfo;
void main() {
  vec2 d = vSeg.zw - vSeg.xy;
  float t = clamp(dot(vP - vSeg.xy, d) / max(1e-8, dot(d, d)), 0., 1.);
  float v = clamp(.5 + (vInfo.x - length(vP - vSeg.xy - d * t)) / ${(SPREAD * 2).toFixed(3)}, 0., 1.);
  gl_FragColor = vInfo.y > .5 ? vec4(v, 0., 0., 1.) : vec4(0., v, 0., 1.);
}`;

const INK_HEAD = `
uniform sampler2D uInk, uTooth; uniform vec3 uWax, uLead; uniform vec2 uPaper; uniform float uShow, uOpaque;
varying vec2 vPage; float waxOn = 0.;`;

const INK_COLOR = `
if (gl_FrontFacing && uShow > .5) {
  vec2 ink = texture2D(uInk, vPage).rg;
  vec2 at = vPage * uPaper;
  vec4 tooth = texture2D(uTooth, at * .31);
  float soft = texture2D(uTooth, at * .083 + .31).r;
  float dNew = (ink.r - .5) * ${(SPREAD * 2).toFixed(3)} + (tooth.g - .5) * .016;
  float dOld = (ink.g - .5) * ${(SPREAD * 2).toFixed(3)} + (tooth.g - .5) * mix(.010, .024, uOpaque) + (soft - .5) * .03 * uOpaque;
  float aNew = max(fwidth(dNew), 1e-4), aOld = max(fwidth(dOld), 1e-4);
  float cOld = smoothstep(-aOld * .8, aOld * .8, dOld);
  float lead = (.95 + .05 * smoothstep(.28, .55, tooth.r)) * mix(.97, 1., soft);
  // viền tranh đã tô: sáp đặc nên cùng một màu trên giấy lẫn trên màu tô; lực tay và hạt sáp chỉ nằm trong lòng nét
  float press = smoothstep(.16, .5, tooth.r + .24 * smoothstep(0., .045, dOld));
  vec3 leadTone = mix(uLead, mix(uLead * 2.6 + .03, uLead * (.8 + .4 * soft), press), uOpaque);
  diffuseColor.rgb = mix(diffuseColor.rgb, leadTone, cOld * mix(lead * .95, 1., uOpaque));
  waxOn = smoothstep(-aNew * .8, aNew * .8, dNew);
  // sáp dày ở giữa nét, thưa hạt hơn về mép
  float body = smoothstep(0., ${(NEW_R * 0.8).toFixed(3)}, dNew);
  float grain = smoothstep(.2, .46, tooth.r + .2 * body);
  vec3 wax = uWax * (.9 + .24 * soft + .1 * (tooth.b - .5));
  diffuseColor.rgb = mix(diffuseColor.rgb, wax, waxOn * mix(.86, 1., grain));
}`;

let tooth: THREE.DataTexture | null = null;
let toothUsers = 0;

/** Mặt nhám của giấy: R hạt nhỏ, G gợn mép, B hạt vừa. Lặp được, có mipmap nên nhìn xa tự mịn. */
function toothTexture(): THREE.DataTexture {
  if (tooth) return tooth;
  const N = 256;
  const layer = (cells: number, seed: number) => {
    const r = rng(seed);
    const v = Float32Array.from({ length: cells * cells }, r);
    return (x: number, y: number) => {
      const fx = (x / N) * cells;
      const fy = (y / N) * cells;
      const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
      const at = (i: number, j: number) => v[(j % cells) * cells + (i % cells)]!;
      const [u, w] = [ss(0, 1, fx - x0), ss(0, 1, fy - y0)];
      return (at(x0, y0) * (1 - u) + at(x0 + 1, y0) * u) * (1 - w) + (at(x0, y0 + 1) * (1 - u) + at(x0 + 1, y0 + 1) * u) * w;
    };
  };
  const [a, b, c, d] = [layer(128, 3), layer(64, 5), layer(28, 7), layer(40, 9)];
  const data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      data[i] = 255 * (0.55 * a(x, y) + 0.45 * b(x, y));
      data[i + 1] = 255 * c(x, y);
      data[i + 2] = 255 * d(x, y);
      data[i + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return (tooth = t);
}

/** Dữ liệu mặt nhám (RGBA, lặp được) để nơi khác vẽ sáp cùng một thứ hạt. */
export function toothData(): { data: Uint8Array; size: number } {
  const { data, width } = toothTexture().image;
  return { data: data as Uint8Array, size: width };
}

/** Giấy vẽ ngà, có thớ rất nhẹ. Lỗ gáy xoắn vẽ sẵn ở mép trên. */
export function paperMap(width: number, height: number, holes: number[], paint?: (c: CanvasRenderingContext2D, px: number) => void): THREE.CanvasTexture {
  const px = 1024 / width;
  return canvas(1024, Math.round(height * px), (c) => {
    c.fillStyle = "#fff8ea";
    c.fillRect(0, 0, 1024, height * px);
    noiseFill(c, 1024, height * px, 4200, 5, 0.05);
    paint?.(c, px);
    c.fillStyle = "#6d5a49";
    for (const x of holes) {
      c.beginPath();
      c.ellipse((x + width / 2) * px, 0.17 * px, 0.05 * px, 0.058 * px, 0, 0, Math.PI * 2);
      c.fill();
    }
  });
}

const ROWS = 30;
const COLS = 12;
const CORNER = 0.1;

export class InkPage {
  readonly mesh: THREE.Mesh;
  private readonly field: THREE.WebGLRenderTarget;
  private readonly inkScene = new THREE.Scene();
  private readonly inkCamera = new THREE.Camera();
  private readonly dabs: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly show = { value: 1 };
  private readonly rest: Float32Array;
  private bent = false;
  private stale = true;
  private scale = 1;
  private origin: Pt = [0, 0];

  constructor(
    readonly width: number,
    readonly height: number,
    map: THREE.Texture,
    colors: { wax?: number; lead?: number; opaque?: boolean } = {},
  ) {
    toothUsers++;
    this.field = new THREE.WebGLRenderTarget(FIELD_PX, Math.round((FIELD_PX * height) / width), { depthBuffer: false, generateMipmaps: false });
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.dabs = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        vertexShader: DAB_VERTEX,
        fragmentShader: DAB_FRAGMENT,
        uniforms: { uSize: { value: new THREE.Vector2(width, height) }, uDrawn: { value: 0 } },
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: THREE.CustomBlending,
        blendEquation: THREE.MaxEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    );
    this.dabs.frustumCulled = false;
    this.inkScene.add(this.dabs);

    const mat = craft({ map, vc: false, rough: 0.94, grain: 0.03, bump: 0, rim: 0, side: THREE.DoubleSide });
    const base = mat.onBeforeCompile;
    const uniforms = {
      uInk: { value: this.field.texture },
      uTooth: { value: toothTexture() },
      uWax: { value: new THREE.Color(colors.wax ?? WAX) },
      uLead: { value: new THREE.Color(colors.lead ?? 0x33333c) },
      uPaper: { value: new THREE.Vector2(width, height) },
      uShow: this.show,
      uOpaque: { value: colors.opaque ? 1 : 0 },
    };
    mat.onBeforeCompile = (s, r) => {
      base.call(mat, s, r);
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPage;").replace("#include <begin_vertex>", "vPage = uv;\n#include <begin_vertex>");
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>${INK_HEAD}`)
        .replace("#include <roughnessmap_fragment>", `${INK_COLOR}\n#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .62, waxOn);`);
    };
    mat.customProgramCacheKey = () => "desk-ink-page";
    vivid(mat);

    const sheet = sheetGeometry(width, height);
    this.rest = (sheet.attributes.position!.array as Float32Array).slice();
    this.mesh = new THREE.Mesh(sheet, mat);
    this.mesh.receiveShadow = true;
    this.mesh.onBeforeRender = (renderer) => this.paint(renderer);
  }

  /** Canh cả bức tranh vào giữa trang, chừa lề (đơn vị thế giới). */
  fit(box: Box, margin = PAGE_MARGIN, top = PAGE_TOP): void {
    const w = this.width - margin * 2;
    const h = this.height - margin - top;
    this.scale = Math.min(w / box.w, h / box.h);
    this.origin = [this.width / 2 - (box.x + box.w / 2) * this.scale, margin + h / 2 + (box.y + box.h / 2) * this.scale];
  }

  /** Độ dài một đơn vị của khung bài trên trang. */
  get unit(): number {
    return this.scale;
  }

  /** Điểm của bài → toạ độ trang (gốc ở giữa mép trên, y hướng lên). */
  place(p: Pt, z = 0, out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(p[0] * this.scale + this.origin[0] - this.width / 2, this.origin[1] - p[1] * this.scale - this.height, z);
  }

  setStrokes(old: readonly InkStroke[], fresh: readonly InkStroke[]): void {
    const seg: number[] = [];
    const info: number[] = [];
    let run = 0;
    const add = (list: readonly InkStroke[], isNew: boolean) => {
      for (const s of list) {
        for (let i = 1; i < s.pts.length; i++) {
          const a = s.pts[i - 1]!;
          const b = s.pts[i]!;
          const x = (p: Pt) => p[0] * this.scale + this.origin[0];
          const y = (p: Pt) => this.origin[1] - p[1] * this.scale;
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * this.scale;
          seg.push(x(a), y(a), x(b), y(b));
          info.push(isNew ? NEW_R : OLD_R, isNew ? 1 : 0, run, run + len);
          run += len;
        }
      }
    };
    add(old, false);
    run = 0;
    add(fresh, true);
    const g = this.dabs.geometry;
    // đổi số đoạn thì phải trả bộ đệm cũ cho GPU trước khi gắn bộ mới
    g.dispose();
    g.setAttribute("aSeg", new THREE.InstancedBufferAttribute(new Float32Array(seg), 4));
    g.setAttribute("aInfo", new THREE.InstancedBufferAttribute(new Float32Array(info), 4));
    g.instanceCount = seg.length / 4;
    this.stale = true;
  }

  /** Đã vẽ được bao nhiêu (đơn vị thế giới, cộng dồn qua các nét mới). */
  setDrawn(length: number): void {
    const u = this.dabs.material.uniforms.uDrawn!;
    if (u.value === length) return;
    u.value = length;
    this.stale = true;
  }

  private paint(renderer: THREE.WebGLRenderer) {
    if (!this.stale) return;
    this.stale = false;
    const target = renderer.getRenderTarget();
    const color = renderer.getClearColor(new THREE.Color());
    const alpha = renderer.getClearAlpha();
    renderer.setRenderTarget(this.field);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, false, false);
    if (this.dabs.geometry.instanceCount > 0) renderer.render(this.inkScene, this.inkCamera);
    renderer.setRenderTarget(target);
    renderer.setClearColor(color, alpha);
  }

  /**
   * Lật trang: 0 = nằm phẳng, 1 = đã vắt hẳn ra sau. Mép dưới cong lên trước rồi cả tờ mới theo qua gáy;
   * chiều dài giấy giữ nguyên nên không bị kéo giãn.
   */
  bend(u: number): void {
    if (u <= 0 && !this.bent) return;
    this.bent = u > 0;
    const pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    if (!this.bent) {
      pos.copyArray(this.rest);
      pos.needsUpdate = true;
      this.mesh.geometry.computeVertexNormals();
      return;
    }
    const swing = 3.34 * ss(0.12, 1, u);
    const curl = 2.5 * ss(0, 0.42, u) * ss(1, 0.5, u);
    const across = COLS + 1;
    let y = 0;
    let z = 0;
    let before = 0;
    for (let r = 0; r <= ROWS; r++) {
      const s = -this.rest[r * across * 3 + 1]!;
      const f = (before + s) / 2 / this.height;
      const a = swing * ss(0, 0.05, f) + curl * f * f;
      y -= Math.cos(a) * (s - before);
      z += Math.sin(a) * (s - before);
      before = s;
      for (let c = 0; c < across; c++) {
        const i = r * across + c;
        pos.setXYZ(i, this.rest[i * 3]!, y, z);
      }
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }

  dispose(): void {
    this.field.dispose();
    this.dabs.geometry.dispose();
    this.dabs.material.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    if (--toothUsers === 0) {
      tooth?.dispose();
      tooth = null;
    }
  }
}

/** Tờ giấy bo góc, gốc ở giữa mép trên, thả xuống theo -y. */
function sheetGeometry(w: number, h: number): THREE.BufferGeometry {
  const ys: number[] = [];
  for (let r = 0; r <= ROWS; r++) {
    if (r < 5) ys.push(CORNER * (1 - Math.cos((r / 5) * (Math.PI / 2))));
    else if (r > ROWS - 5) ys.push(h - CORNER * (1 - Math.cos(((ROWS - r) / 5) * (Math.PI / 2))));
    else ys.push(CORNER + ((h - CORNER * 2) * (r - 5)) / (ROWS - 10));
  }
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  ys.forEach((y, r) => {
    const near = Math.min(y, h - y);
    const cut = near < CORNER ? CORNER - Math.sqrt(CORNER * CORNER - (CORNER - near) ** 2) : 0;
    for (let c = 0; c <= COLS; c++) {
      const x = (c / COLS - 0.5) * (w - cut * 2);
      pos.push(x, -y, 0);
      uv.push(x / w + 0.5, 1 - y / h);
      if (r < ROWS && c < COLS) {
        const i = r * (COLS + 1) + c;
        idx.push(i, i + COLS + 1, i + 1, i + 1, i + COLS + 1, i + COLS + 2);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
