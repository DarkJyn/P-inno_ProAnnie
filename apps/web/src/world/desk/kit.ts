/**
 * Bộ đồ nghề "đồ chơi làm tay" dùng chung cho mọi vật trên bàn: vật liệu có thớ, gộp khối theo màu,
 * nặn khối liền, ống mềm, bóng chạm, gỗ / giấy / sáp vẽ bằng canvas, và giải phóng bộ nhớ.
 *
 * Tài nguyên dùng lại nhiều cảnh (vật liệu trong bảng chung, texture chung) đánh dấu bằng `shared()`;
 * `disposeTree` bỏ qua chúng.
 */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// ---------------------------------------------------------------- toán nhỏ

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** smoothstep; a > b thì dốc ngược. */
export const ss = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Số ngẫu nhiên có hạt giống: cùng seed thì cùng hình, ảnh chụp so sánh được. */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bảng màu tiết chế: tường xanh rêu xám, gỗ mật ong, giấy ngà, một điểm nhấn san hô. */
export const C = {
  wall: 0x6f9d95,
  oak: 0xd9a066,
  oakLight: 0xe8bd85,
  walnut: 0x6b4029,
  paper: 0xf6ead2,
  ink: 0x2c3550,
  coral: 0xe8604a,
  mustard: 0xf0b23c,
  blue: 0x3a62c8,
  terracotta: 0xc96f4a,
  moss: 0x7c9a4e,
  leaf: 0x6fa052,
  leafDark: 0x4d7d45,
  skin: 0xffcfae,
  hair: 0x54301f,
  cream: 0xfff3df,
  water: 0x5fb0c4,
  cloud: 0xf4f1ee,
  slate: 0x34403f,
  soil: 0x4a3024,
  brass: 0xd9a441,
};

// ---------------------------------------------------------------- vòng đời tài nguyên

type Disposable = THREE.Material | THREE.Texture | THREE.BufferGeometry;

/** Đánh dấu tài nguyên dùng chung cho nhiều cảnh: disposeTree sẽ không giải phóng. */
export function shared<T extends Disposable>(x: T): T {
  x.userData.shared = true;
  return x;
}

function release(x: Disposable) {
  if (!x.userData.shared) x.dispose();
}

/** Gỡ khỏi cảnh và giải phóng geometry, material, texture của cả cây (trừ thứ đã đánh dấu `shared`). */
export function disposeTree(root: THREE.Object3D): void {
  const done = new Set<Disposable>();
  const once = (x: Disposable) => {
    if (done.has(x)) return;
    done.add(x);
    release(x);
  };
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) once(m.geometry);
    if (m.material) {
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        if (!mat.userData.shared) for (const v of Object.values(mat)) if (v instanceof THREE.Texture) once(v);
        once(mat);
      }
    }
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  });
  root.removeFromParent();
}

// ---------------------------------------------------------------- vật liệu

export interface CraftOpts {
  color?: number;
  rough?: number;
  metal?: number;
  /** Độ đậm nhạt của thớ, 0..0.4. */
  grain?: number;
  /** Độ gồ của thớ, 0..0.02. */
  bump?: number;
  /** Số hạt thớ trên một đơn vị dài của vật. */
  freq?: number;
  /** Viền sáng mềm ở mép khối. */
  rim?: number;
  rimColor?: number;
  map?: THREE.Texture | null;
  bumpMap?: THREE.Texture | null;
  bumpScale?: number;
  side?: THREE.Side;
  flat?: boolean;
  env?: number;
  emissive?: number;
  emissiveIntensity?: number;
  /** Màu lấy từ đỉnh (mặc định có, hợp với Parts). */
  vc?: boolean;
}

/** Số ô nhiễu trên một cạnh của tấm thớ. */
const GRAIN_CELLS = 16;
let grainTexture: THREE.DataTexture | null = null;

/**
 * Tấm thớ lặp được: R = độ đậm, GB = độ dốc theo u, v. Tính MỘT lần trên máy bé,
 * nhờ có mipmap nên nhìn xa thớ tự tan, không lấp lánh.
 */
function grainTex(): THREE.DataTexture {
  if (grainTexture) return grainTexture;
  const N = 256;
  const layer = (cells: number, seed: number) => {
    const r = rng(seed);
    const v = Float32Array.from({ length: cells * cells }, r);
    return (x: number, y: number) => {
      const fx = (x / N) * cells;
      const fy = (y / N) * cells;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const at = (i: number, j: number) => v[((j + cells) % cells) * cells + ((i + cells) % cells)]!;
      const u = ss(0, 1, fx - x0);
      const w = ss(0, 1, fy - y0);
      return mix(mix(at(x0, y0), at(x0 + 1, y0), u), mix(at(x0, y0 + 1), at(x0 + 1, y0 + 1), u), w);
    };
  };
  const a = layer(GRAIN_CELLS, 11);
  const b = layer(GRAIN_CELLS * 4, 12);
  const c = layer(GRAIN_CELLS * 8, 13);
  const h = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h[y * N + x] = a(x, y) * 0.52 + b(x, y) * 0.33 + c(x, y) * 0.15;
  const data = new Uint8Array(N * N * 4);
  const at = (x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)]!;
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      data[i] = clamp(at(x, y)) * 255;
      data[i + 1] = clamp(0.5 + (at(x + 1, y) - at(x - 1, y)) * 2) * 255;
      data[i + 2] = clamp(0.5 + (at(x, y + 1) - at(x, y - 1)) * 2) * 255;
      data[i + 3] = 255;
    }
  }
  const t = shared(new THREE.DataTexture(data, N, N));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  grainTexture = t;
  return t;
}

const CRAFT_HEAD = `#include <common>
varying vec3 vObj;
uniform sampler2D uGrainMap;
uniform float uGrain, uBump, uFreq;
uniform vec3 uRim;
uniform mat3 normalMatrix;
vec3 gA, gB;
float gN;`;

/** Hai phép chiếu xiên, trung bình lại: không có đường nối như chiếu ba mặt mà chỉ tốn hai lần đọc texture. */
const CRAFT_COLOR = `#include <color_fragment>
gA = texture2D(uGrainMap, (vObj.xy + vObj.z * vec2(.71, .43)) * uFreq).xyz;
gB = texture2D(uGrainMap, (vObj.zy + vObj.x * vec2(-.57, .69)) * uFreq + .37).xyz;
gN = (gA.x + gB.x) * .5 - .5;
diffuseColor.rgb *= 1. + gN * uGrain * 1.7;`;

const CRAFT_NORMAL = `#include <normal_fragment_maps>
if (uBump > 0.) {
  vec2 a = gA.yz - .5, b = gB.yz - .5;
  vec3 g = vec3(a.x, a.y, dot(a, vec2(.71, .43))) + vec3(dot(b, vec2(-.57, .69)), b.y, b.x);
  normal = normalize(normal - normalMatrix * g * uBump * 32.);
}`;

const CRAFT_RIM = `float fr = pow(1. - saturate(dot(normal, normalize(vViewPosition))), 2.6);
outgoingLight += uRim * fr * (diffuseColor.rgb * .75 + .12);
#include <opaque_fragment>`;

/** MeshStandard + thớ mịn theo không gian vật (như sáp, đất, gỗ sơn) + viền sáng mềm ở mép. */
export function craft(o: CraftOpts = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color: o.color ?? 0xffffff,
    roughness: o.rough ?? 0.72,
    metalness: o.metal ?? 0,
    vertexColors: o.vc ?? true,
    map: o.map ?? null,
    bumpMap: o.bumpMap ?? null,
    bumpScale: o.bumpScale ?? 1,
    side: o.side ?? THREE.FrontSide,
    flatShading: !!o.flat,
    envMapIntensity: o.env ?? 1,
    emissive: o.emissive ?? 0,
    emissiveIntensity: o.emissiveIntensity ?? 1,
  });
  const uniforms = {
    uGrainMap: { value: grainTex() },
    uGrain: { value: o.grain ?? 0.12 },
    uBump: { value: o.bump ?? 0.006 },
    uRim: { value: new THREE.Color(o.rimColor ?? 0xffd9a8).multiplyScalar(o.rim ?? 0.28) },
    uFreq: { value: (o.freq ?? 7) / GRAIN_CELLS },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", CRAFT_HEAD)
      .replace("#include <color_fragment>", CRAFT_COLOR)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gN * .22, .04, 1.);")
      .replace("#include <normal_fragment_maps>", CRAFT_NORMAL)
      .replace("#include <opaque_fragment>", CRAFT_RIM);
  };
  m.customProgramCacheKey = () => "craft";
  return m;
}

/**
 * Thủy tinh giả: trong ở giữa, đục dần ở mép, điểm sáng đục hẳn. Không khúc xạ, không render thêm lượt.
 * Dựng hai lớp: BackSide vẽ trước (renderOrder 1), FrontSide vẽ sau cùng (renderOrder 5).
 */
export function glass(tint: number, center: number, edge: number, side: THREE.Side = THREE.FrontSide): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.06, transparent: true, depthWrite: false, side, envMapIntensity: 2.4 });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float gf = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.2);
float sp = dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(.33));
diffuseColor.a = clamp(mix(${center.toFixed(3)}, ${edge.toFixed(3)}, gf) + sp * 1.1, 0., .96);
#include <opaque_fragment>`,
    );
  };
  m.customProgramCacheKey = () => `glass${center.toFixed(3)}/${edge.toFixed(3)}`;
  return m;
}

// ---------------------------------------------------------------- gộp khối

export interface PartTransform {
  p?: [number, number, number];
  r?: [number, number, number];
  s?: number | [number, number, number];
}
export type PartColor = number | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color);

/** Gom nhiều khối cùng chất liệu thành MỘT mesh, màu nằm trong đỉnh. shade: tối dần về chân khối (AO giả). */
export class Parts {
  list: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: PartColor, t: PartTransform = {}, shade = 0): this {
    const g = geo.clone();
    const count = g.attributes.position!.count;
    if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i));
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uv") g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));

    const pos = g.attributes.position as THREE.BufferAttribute;
    const nor = g.attributes.normal as THREE.BufferAttribute;
    g.computeBoundingBox();
    const y0 = g.boundingBox!.min.y;
    const height = g.boundingBox!.max.y - y0 || 1;
    const colors = new Float32Array(count * 3);
    const c = new THREE.Color();
    const p = V();
    const n = V();
    for (let i = 0; i < count; i++) {
      p.fromBufferAttribute(pos, i);
      if (typeof color === "number") c.set(color);
      else c.copy(color(p, n.fromBufferAttribute(nor, i)));
      if (shade) c.multiplyScalar(1 - shade * (1 - ss(0, 0.6, (p.y - y0) / height)));
      c.toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const s = t.s ?? 1;
    g.applyMatrix4(
      new THREE.Matrix4().compose(
        V(...(t.p ?? [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(t.r ?? [0, 0, 0]))),
        typeof s === "number" ? V(s, s, s) : V(...s),
      ),
    );
    this.list.push(g);
    return this;
  }

  /** Geometry đã gộp, chưa thành mesh (dùng cho InstancedMesh). */
  geometry(): THREE.BufferGeometry {
    const g = mergeGeometries(this.list, false);
    if (!g) throw new Error("Parts: không gộp được khối");
    return g;
  }

  mesh(mat: THREE.Material, parent?: THREE.Object3D, cast = true, receive = true): THREE.Mesh {
    const m = new THREE.Mesh(this.geometry(), mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent?.add(m);
    return m;
  }
}

// ---------------------------------------------------------------- hình khối

/** Hộp bo cạnh; mọi khối vuông trên bàn đều dùng cái này để không có cạnh sắc. */
export const rbox = (w: number, h: number, d: number, r = 0.1, seg = 4) =>
  new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const sph = (r = 1, w = 32, h = 22) => new THREE.SphereGeometry(r, w, h);
export const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 8, 18);

/** Khối tiện tròn. Hồ sơ [bán kính, y] viết từ dưới lên = mặt ngoài; từ trên xuống = mặt trong. detail: số đoạn trên mỗi điểm hồ sơ. */
export function lathe(profile: [number, number][], seg = 48, smooth = true, detail = 5): THREE.BufferGeometry {
  let pts = profile.map(([x, y]) => new THREE.Vector2(Math.max(0.0001, x), y));
  if (smooth) {
    pts = new THREE.SplineCurve(pts).getPoints(profile.length * detail);
    for (const p of pts) p.x = Math.max(0.0001, p.x);
  }
  return new THREE.LatheGeometry(pts, seg);
}

/** Méo nhẹ như nặn tay (biên độ nhỏ nên giữ pháp tuyến cũ). */
export function wobble<T extends THREE.BufferGeometry>(g: T, a: number, f = 1.7, seed = 0): T {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    p.setXYZ(
      i,
      x + a * Math.sin(y * f + z * f * 0.7 + seed),
      y + a * 0.6 * Math.sin(x * f * 0.8 + z * f + seed * 2),
      z + a * Math.sin(x * f + y * f * 0.6 + seed * 3),
    );
  }
  return g;
}

/** Mặt cầu biến dạng theo hướng: fn(hướng) → bán kính hoặc điểm. Một khối liền, pháp tuyến mượt (tóc, đầu, mây...). */
export function sculpt(fn: (d: THREE.Vector3) => number | THREE.Vector3, w = 72, h = 54): THREE.BufferGeometry {
  let g: THREE.BufferGeometry = new THREE.SphereGeometry(1, w, h);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-4);
  const p = g.attributes.position as THREE.BufferAttribute;
  const d = V();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    const r = fn(d.clone());
    if (typeof r === "number") d.multiplyScalar(r);
    else d.copy(r);
    p.setXYZ(i, d.x, d.y, d.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Đám mây bông: hợp mềm nhiều quả cầu [x, y, z, r] nhìn từ tâm, thành một lưới liền không đường cắt. */
export function cloudGeo(balls: [number, number, number, number][], fuzz = 0.03, w = 80, h = 56): THREE.BufferGeometry {
  const k = 15;
  return sculpt(
    (d) => {
      let sum = 0;
      for (const [x, y, z, r] of balls) {
        const b = d.x * x + d.y * y + d.z * z;
        const disc = b * b - (x * x + y * y + z * z - r * r);
        if (disc > 0) sum += Math.exp(k * (b + Math.sqrt(disc)));
      }
      const fluff = Math.sin(d.x * 23 + d.y * 7) * Math.sin(d.y * 19 + d.z * 5) * Math.sin(d.z * 21);
      return Math.log(sum + 1) / k + fuzz * fluff;
    },
    w,
    h,
  );
}

const TUBE_UP = V(0.13, 0.31, 0.94).normalize();

/** Ống mềm cập nhật được mỗi khung: tay áo, sợi dây. n = số vòng, k = số cạnh. */
export class SoftTube {
  mesh: THREE.Mesh;
  private pos: THREE.BufferAttribute;
  private nor: THREE.BufferAttribute;
  private pts: THREE.Vector3[];
  private tan = V();
  private a = V();
  private b = V();

  constructor(
    private n: number,
    private k: number,
    color: number,
    mat: THREE.Material,
  ) {
    const count = n * k;
    this.pts = Array.from({ length: n }, () => V());
    this.pos = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.nor = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const c = new THREE.Color(color);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(col, i * 3);
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < k; j++) {
        const p = i * k + j;
        const q = i * k + ((j + 1) % k);
        idx.push(p, p + k, q, q, p + k, q + k);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", this.pos);
    g.setAttribute("normal", this.nor);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  update(at: (u: number) => THREE.Vector3, rad: (u: number) => number): void {
    const { n, k, pts, tan, a, b } = this;
    for (let i = 0; i < n; i++) pts[i]!.copy(at(i / (n - 1)));
    for (let i = 0; i < n; i++) {
      const p = pts[i]!;
      tan.copy(pts[Math.min(n - 1, i + 1)]!).sub(pts[Math.max(0, i - 1)]!).normalize();
      a.crossVectors(tan, TUBE_UP).normalize();
      b.crossVectors(tan, a);
      const r = rad(i / (n - 1));
      for (let j = 0; j < k; j++) {
        const t = (j / k) * Math.PI * 2;
        const cos = Math.cos(t);
        const sin = Math.sin(t);
        const x = a.x * cos + b.x * sin;
        const y = a.y * cos + b.y * sin;
        const z = a.z * cos + b.z * sin;
        this.pos.setXYZ(i * k + j, p.x + x * r, p.y + y * r, p.z + z * r);
        this.nor.setXYZ(i * k + j, x, y, z);
      }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- vẽ bằng canvas

export function canvas(w: number, h: number, fn: (c: CanvasRenderingContext2D) => void, srgb = true): THREE.CanvasTexture {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  fn(el.getContext("2d")!);
  const t = new THREE.CanvasTexture(el);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");

/** Ván gỗ có vân và mắt gỗ; lặp được theo chiều ngang. planks = số tấm ván xếp dọc. */
export function woodTex(base: number, dark: string, light: string, seed: number, planks = 3, W = 1024, H = 1024): THREE.CanvasTexture {
  return canvas(W, H, (c) => {
    const r = rng(seed);
    const ph = H / planks;
    c.fillStyle = hex(base);
    c.fillRect(0, 0, W, H);
    for (let p = 0; p < planks; p++) {
      const top = p * ph;
      c.save();
      c.beginPath();
      c.rect(0, top, W, ph);
      c.clip();
      c.fillStyle = r() > 0.5 ? dark : light;
      c.globalAlpha = 0.05 + r() * 0.13;
      c.fillRect(0, top, W, ph);
      // vân chạy ngang, lượn quanh mắt gỗ
      const kx = r() * W;
      const ky = (p + 0.3 + r() * 0.4) * ph;
      for (let i = 0; i < 130; i++) {
        const y0 = top + r() * ph;
        c.globalAlpha = 0.04 + r() * 0.13;
        c.strokeStyle = r() > 0.35 ? dark : light;
        c.lineWidth = 0.6 + r() * 2.6;
        c.beginPath();
        for (let x = 0; x <= W; x += 16) {
          const dy = y0 - ky;
          const dx = Math.min(Math.abs(x - kx), W - Math.abs(x - kx));
          const around = Math.sign(dy || 1) * 26 * Math.exp(-(dx * dx) / 7000 - (dy * dy) / 5000);
          const y = y0 + around + 5 * Math.sin((x / W) * Math.PI * 2 + p * 2 + y0 * 0.01);
          if (x) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.stroke();
      }
      if (planks > 1) {
        c.globalAlpha = 0.4;
        c.fillStyle = dark;
        c.beginPath();
        c.ellipse(kx, ky, 13, 6, 0, 0, 7);
        c.fill();
      }
      c.restore();
      // khe ván: rãnh tối và mép vát sáng
      if (planks > 1) {
        c.globalAlpha = 0.55;
        c.fillStyle = "#4a2712";
        c.fillRect(0, top - 1.5, W, 3);
        c.globalAlpha = 0.25;
        c.fillStyle = "#fff0cf";
        c.fillRect(0, top + 2, W, 2);
      }
      c.globalAlpha = 1;
    }
  });
}

/** Lấm tấm sợi giấy / hạt vữa. */
export function noiseFill(c: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number, a = 0.05): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    c.globalAlpha = a * r();
    c.fillStyle = r() > 0.5 ? "#7a5230" : "#ffffff";
    const x = r() * w;
    const y = r() * h;
    c.fillRect(x, y, 1 + r() * 6, 1 + r() * 1.5);
  }
  c.globalAlpha = 1;
}

/** Nét sáp: danh sách điểm trên giấy, màu, bề rộng nét (px của canvas). */
export interface Stroke {
  pts: [number, number][];
  color: string;
  w: number;
}

export function resample(pts: [number, number][], step = 3): [number, number][] {
  const out: [number, number][] = [pts[0]!];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]!;
    const [x1, y1] = pts[i]!;
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
    for (let k = 1; k <= n; k++) out.push([mix(x0, x1, k / n), mix(y0, y1, k / n)]);
  }
  return out;
}

/** Chấm hạt sáp theo đường; vẽ tiếp được từ a → b (0..1) để thấy nét chạy ra. */
export function crayon(c: CanvasRenderingContext2D, s: Stroke, a = 0, b = 1, alpha = 0.5): void {
  const p = resample(s.pts);
  c.fillStyle = s.color;
  const last = Math.floor(b * p.length);
  for (let i = Math.floor(a * p.length); i < last; i++) {
    const r = rng(i * 977 + p.length);
    const [x, y] = p[i]!;
    for (let k = 0; k < 9; k++) {
      const angle = r() * Math.PI * 2;
      const q = Math.sqrt(r()) * s.w * 0.5;
      c.globalAlpha = alpha * (0.35 + 0.65 * r());
      const z = 1.6 + r() * s.w * 0.3;
      c.fillRect(x + Math.cos(angle) * q, y + Math.sin(angle) * q, z, z);
    }
  }
  c.globalAlpha = 1;
}

/** Cung elip thành danh sách điểm; wob = méo như tay vẽ. */
export function arcPts(x: number, y: number, rx: number, ry: number, a0: number, a1: number, n = 48, wob = 0): [number, number][] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = mix(a0, a1, i / n);
    const k = 1 + wob * Math.sin(a * 3 + 1) + wob * 0.6 * Math.sin(a * 5);
    return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
  });
}

// ---------------------------------------------------------------- bóng chạm

let contactMat: THREE.MeshBasicMaterial | null = null;

function contactMaterial(): THREE.MeshBasicMaterial {
  if (contactMat) return contactMat;
  const map = shared(
    canvas(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.45, "rgba(255,255,255,.62)");
      g.addColorStop(0.75, "rgba(255,255,255,.18)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 128, 128);
    }),
  );
  contactMat = shared(
    new THREE.MeshBasicMaterial({
      color: 0x3a1c10,
      map,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  return contactMat;
}

/** Gọi khi đóng bàn học: trả bộ nhớ GPU của tài nguyên dùng chung (dùng lại thì three tự nạp lại). */
export function releaseShared(): void {
  grainTexture?.dispose();
  contactMat?.map?.dispose();
  contactMat?.dispose();
}

/** Bóng chạm mềm dưới chân vật, cả nhóm một lần vẽ. Mỗi vệt: [x, z, bán kính x, bán kính z, độ đậm, y?]. */
export function contact(parent: THREE.Object3D, list: [number, number, number, number, number, number?][]): THREE.Mesh {
  const blobs = list.map(([x, z, rx, rz, a, y]) => {
    const g = new THREE.PlaneGeometry(rx * 2, rz * 2);
    g.rotateX(-Math.PI / 2);
    g.translate(x, (y ?? 0) + 0.012, z);
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array([1, 1, 1, a, 1, 1, 1, a, 1, 1, 1, a, 1, 1, 1, a]), 4));
    return g;
  });
  const m = new THREE.Mesh(mergeGeometries(blobs)!, contactMaterial());
  m.renderOrder = 1;
  m.userData.ghost = true;
  m.raycast = () => {};
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------- bóng đổ nhẹ

/** Khối ít tam giác hơn mức này thì để nguyên. */
const THIN_FROM = 900;

/** Bản thưa của lưới: gom đỉnh theo ô vuông cạnh `cell`, giữ một đỉnh có sẵn cho mỗi ô. Trả chỉ số tam giác còn lại. */
export function thinIndex(g: THREE.BufferGeometry, cell: number): number[] {
  const pos = g.attributes.position!;
  const bone = g.attributes.skinIndex;
  const index = g.index!;
  const first = new Map<string, number>();
  const rep = new Int32Array(pos.count).fill(-1);
  const pick = (v: number) => {
    if (rep[v]! >= 0) return rep[v]!;
    const key = `${Math.floor(pos.getX(v) / cell)},${Math.floor(pos.getY(v) / cell)},${Math.floor(pos.getZ(v) / cell)},${bone ? bone.getX(v) : 0}`;
    const known = first.get(key);
    if (known === undefined) first.set(key, v);
    return (rep[v] = known ?? v);
  };
  const out: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = pick(index.getX(i)), b = pick(index.getX(i + 1)), c = pick(index.getX(i + 2));
    if (a !== b && b !== c && c !== a) out.push(a, b, c);
  }
  return out;
}

/**
 * Bóng đổ không cần lưới mịn: nối bản thưa vào sau chỉ số của lưới, chỉ lúc vẽ bóng mới dùng tới.
 * Bỏ qua lưới đổi hình mỗi khung (dây, giấy gấp) và lưới đang tự giới hạn phần được vẽ.
 */
export function thinShadows(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.castShadow || m.userData.thin) return;
    m.userData.thin = true;
    const g = m.geometry;
    let cut = g.userData.thin as { full: number; low: number } | null | undefined;
    if (cut === undefined) {
      cut = null;
      const pos = g.attributes.position as THREE.BufferAttribute;
      const steady = pos.usage === THREE.StaticDrawUsage && !g.groups.length && g.drawRange.count === Infinity && Object.keys(g.morphAttributes).length === 0;
      if (steady && g.index && g.index.count / 3 >= THIN_FROM) {
        if (!g.boundingSphere) g.computeBoundingSphere();
        const low = thinIndex(g, g.boundingSphere!.radius / 13);
        const full = g.index.count;
        if (low.length < full * 0.7) {
          const all = pos.count > 65535 ? new Uint32Array(full + low.length) : new Uint16Array(full + low.length);
          all.set(g.index.array as Uint16Array | Uint32Array);
          all.set(low, full);
          g.setIndex(new THREE.BufferAttribute(all, 1));
          g.setDrawRange(0, full);
          cut = { full, low: low.length };
        }
      }
      g.userData.thin = cut;
    }
    if (!cut) return;
    const { full, low } = cut;
    m.onBeforeShadow = () => g.setDrawRange(full, low);
    m.onAfterShadow = () => g.setDrawRange(0, full);
  });
}
