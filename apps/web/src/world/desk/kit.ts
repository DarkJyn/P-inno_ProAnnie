/** Bộ đồ nghề "đồ chơi làm tay": vật liệu có thớ, gộp khối theo màu, bóng chạm, vải/giấy/gỗ vẽ bằng canvas. */
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Bảng màu tiết chế: tường xanh rêu xám, gỗ mật ong, giấy ngà, một điểm nhấn san hô. */
export const C = {
  wall: 0x6f9d95, oak: 0xd9a066, oakLight: 0xe8bd85, walnut: 0x6b4029, paper: 0xf6ead2, ink: 0x2c3550,
  coral: 0xe8604a, mustard: 0xf0b23c, blue: 0x3a62c8, terracotta: 0xc96f4a, moss: 0x7c9a4e, leaf: 0x6fa052, leafDark: 0x4d7d45,
  skin: 0xffcfae, hair: 0x54301f, cream: 0xfff3df, water: 0x5fb0c4, cloud: 0xf4f1ee, slate: 0x34403f, soil: 0x4a3024, brass: 0xd9a441,
};

export interface CraftOpts { rough?: number; metal?: number; grain?: number; bump?: number; rim?: number; rimColor?: number; map?: THREE.Texture | null; bumpMap?: THREE.Texture | null; bumpScale?: number; side?: THREE.Side; flat?: boolean; env?: number; freq?: number; emissive?: number; emissiveIntensity?: number; vc?: boolean; color?: number }
/** MeshStandard + thớ mịn theo không gian vật (như sáp/đất/gỗ sơn) + viền sáng mềm ở mép. */
export function craft(o: CraftOpts = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? 0xffffff, roughness: o.rough ?? 0.72, metalness: o.metal ?? 0, vertexColors: o.vc ?? true, map: o.map ?? null, bumpMap: o.bumpMap ?? null, bumpScale: o.bumpScale ?? 1, side: o.side ?? THREE.FrontSide, flatShading: !!o.flat, envMapIntensity: o.env ?? 1, emissive: o.emissive ?? 0, emissiveIntensity: o.emissiveIntensity ?? 1 });
  const U = { uGrain: { value: o.grain ?? 0.12 }, uBump: { value: o.bump ?? 0.006 }, uRim: { value: new THREE.Color(o.rimColor ?? 0xffd9a8).multiplyScalar(o.rim ?? 0.28) }, uFreq: { value: o.freq ?? 7 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vObj;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vObj; uniform float uGrain,uBump,uFreq; uniform vec3 uRim; float gN;
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace("#include <color_fragment>", "#include <color_fragment>\ngN = vn(vObj*uFreq)*.6+vn(vObj*uFreq*4.1)*.4; diffuseColor.rgb *= 1.+(gN-.5)*uGrain;")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor+(gN-.5)*.22,.04,1.);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
if(uBump>0.){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec2 dh=vec2(dFdx(gN),dFdy(gN))*uBump; vec3 r1=cross(sy,normal), r2=cross(normal,sx); float d=dot(sx,r1); vec3 g=sign(d)*(dh.x*r1+dh.y*r2); normal=normalize(abs(d)*normal-g); }`)
      .replace("#include <opaque_fragment>", "float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.6); outgoingLight += uRim*fr*(diffuseColor.rgb*.75+.12);\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "craft";
  return m;
}

type Tr = { p?: [number, number, number]; r?: [number, number, number]; s?: number | [number, number, number] };
/** Gom nhiều khối cùng chất liệu thành MỘT mesh, màu nằm trong đỉnh. shade: tối dần về chân khối (AO giả). */
export class Parts {
  list: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, color: number | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color), t: Tr = {}, shade = 0): this {
    let q = g.clone();
    if (!q.index) q.setIndex([...Array(q.attributes.position!.count).keys()]);
    for (const k of Object.keys(q.attributes)) if (!["position", "normal", "uv"].includes(k)) q.deleteAttribute(k);
    const n = q.attributes.position!.count; const col = new Float32Array(n * 3); const c = new THREE.Color(); const p = V(); const nn = V();
    q.computeBoundingBox(); const y0 = q.boundingBox!.min.y, dy = q.boundingBox!.max.y - y0 || 1;
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(q.attributes.position as THREE.BufferAttribute, i); nn.fromBufferAttribute(q.attributes.normal as THREE.BufferAttribute, i);
      if (typeof color === "number") c.set(color); else c.copy(color(p, nn));
      if (shade) c.multiplyScalar(1 - shade * (1 - ss(0, 0.6, (p.y - y0) / dy)));
      c.toArray(col, i * 3);
    }
    q.setAttribute("color", new THREE.BufferAttribute(col, 3));
    if (!q.attributes.uv) q.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const s = t.s ?? 1; const m = new THREE.Matrix4().compose(V(...(t.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(t.r ?? [0, 0, 0]))), typeof s === "number" ? V(s, s, s) : V(...s));
    q.applyMatrix4(m); this.list.push(q); return this;
  }
  mesh(mat: THREE.Material, parent?: THREE.Object3D, cast = true, receive = true): THREE.Mesh {
    const m = new THREE.Mesh(mergeGeometries(this.list, false)!, mat); m.castShadow = cast; m.receiveShadow = receive; parent?.add(m); return m;
  }
}

export const rbox = (w: number, h: number, d: number, r = 0.1, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const sph = (r = 1, w = 32, h = 22) => new THREE.SphereGeometry(r, w, h);
export const cap = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 8, 18);
export const lathe = (pts: [number, number][], seg = 48, smooth = true) => {
  let v = pts.map(([x, y]) => new THREE.Vector2(Math.max(0.0001, x), y)); // hồ sơ viết từ dưới lên = mặt ngoài; viết từ trên xuống = mặt trong
  if (smooth) v = new THREE.SplineCurve(v).getPoints(pts.length * 5);
  return new THREE.LatheGeometry(v, seg);
};
/** Méo nhẹ như nặn tay (biên độ nhỏ nên giữ pháp tuyến cũ). */
export function wobble(g: THREE.BufferGeometry, a: number, f = 1.7, seed = 0) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + a * Math.sin(y * f + z * f * 0.7 + seed), y + a * 0.6 * Math.sin(x * f * 0.8 + z * f + seed * 2), z + a * Math.sin(x * f + y * f * 0.6 + seed * 3)); }
  return g;
}
/** Mặt cầu biến dạng theo hướng: r(dir) → một khối liền (tóc, đầu, mây...). */
export function sculpt(fn: (d: THREE.Vector3) => number | THREE.Vector3, w = 72, h = 54) {
  let g: THREE.BufferGeometry = new THREE.SphereGeometry(1, w, h); g.deleteAttribute("uv"); g.deleteAttribute("normal"); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position as THREE.BufferAttribute; const d = V();
  for (let i = 0; i < p.count; i++) { d.fromBufferAttribute(p, i).normalize(); const r = fn(d.clone()); if (typeof r === "number") d.multiplyScalar(r); else d.copy(r); p.setXYZ(i, d.x, d.y, d.z); }
  g.computeVertexNormals(); return g;
}
/** Đám mây bông: hợp mềm nhiều quả cầu nhìn từ tâm. */
export function cloudGeo(balls: [number, number, number, number][], fuzz = 0.03, w = 80, h = 56) {
  return sculpt((d) => {
    let sum = 0; const k = 15;
    for (const [x, y, z, r] of balls) { const b = d.x * x + d.y * y + d.z * z; const disc = b * b - (x * x + y * y + z * z - r * r); if (disc > 0) sum += Math.exp(k * (b + Math.sqrt(disc))); }
    const r = Math.log(sum + 1) / k; return r + fuzz * (Math.sin(d.x * 23 + d.y * 7) * Math.sin(d.y * 19 + d.z * 5) * Math.sin(d.z * 21));
  }, w, h);
}

/** Ống mềm cập nhật mỗi khung: tay áo, sợi dây. */
export class SoftTube {
  mesh: THREE.Mesh; private pos: THREE.BufferAttribute; private nor: THREE.BufferAttribute;
  constructor(private n: number, private k: number, color: number, mat: THREE.Material) {
    const g = new THREE.BufferGeometry(); const N = n * k; this.pos = new THREE.BufferAttribute(new Float32Array(N * 3), 3); this.nor = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
    const c = new THREE.Color(color); const col = new Float32Array(N * 3); for (let i = 0; i < N; i++) c.toArray(col, i * 3);
    const idx: number[] = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const a = i * k + j, b = i * k + ((j + 1) % k); idx.push(a, a + k, b, b, a + k, b + k); }
    g.setAttribute("position", this.pos); g.setAttribute("normal", this.nor); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(N * 2), 2)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }
  update(at: (u: number) => THREE.Vector3, rad: (u: number) => number) {
    const T = V(), A = V(), B = V(), d = V(); const up = V(0.13, 0.31, 0.94).normalize();
    for (let i = 0; i < this.n; i++) {
      const u = i / (this.n - 1); const p = at(u); T.copy(at(Math.min(1, u + 0.02))).sub(at(Math.max(0, u - 0.02))).normalize();
      A.crossVectors(T, up).normalize(); B.crossVectors(T, A); const r = rad(u);
      for (let j = 0; j < this.k; j++) { const a = (j / this.k) * Math.PI * 2; d.copy(A).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); const q = i * this.k + j; this.pos.setXYZ(q, p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); this.nor.setXYZ(q, d.x, d.y, d.z); }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}

export function canvas(w: number, h: number, fn: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const el = document.createElement("canvas"); el.width = w; el.height = h; fn(el.getContext("2d")!); const t = new THREE.CanvasTexture(el); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
export function woodTex(base: number, dark: string, light: string, seed: number, planks = 3, W = 1024, H = 1024) {
  return canvas(W, H, (c) => {
    const r = rng(seed); c.fillStyle = hex(base); c.fillRect(0, 0, W, H); const ph = H / planks;
    for (let p = 0; p < planks; p++) {
      c.save(); c.beginPath(); c.rect(0, p * ph, W, ph); c.clip(); c.fillStyle = r() > 0.5 ? dark : light; c.globalAlpha = 0.05 + r() * 0.13; c.fillRect(0, p * ph, W, ph);
      const kx = r() * W, ky = (p + 0.3 + r() * 0.4) * ph;
      for (let i = 0; i < 130; i++) {
        const y0 = p * ph + r() * ph; c.globalAlpha = 0.04 + r() * 0.13; c.strokeStyle = r() > 0.35 ? dark : light; c.lineWidth = 0.6 + r() * 2.6; c.beginPath();
        for (let x = 0; x <= W; x += 16) { const dy = y0 - ky, dx = Math.min(Math.abs(x - kx), W - Math.abs(x - kx)); const y = y0 + Math.sign(dy || 1) * 26 * Math.exp(-(dx * dx) / 7000 - (dy * dy) / 5000) + 5 * Math.sin((x / W) * Math.PI * 2 + p * 2 + y0 * 0.01); x ? c.lineTo(x, y) : c.moveTo(x, y); }
        c.stroke();
      }
      if (planks > 1) { c.globalAlpha = 0.4; c.fillStyle = dark; c.beginPath(); c.ellipse(kx, ky, 13, 6, 0, 0, 7); c.fill(); } c.restore();
      c.globalAlpha = 0.55; c.fillStyle = "#4a2712"; c.fillRect(0, p * ph - 1.5, W, 3); c.globalAlpha = 0.25; c.fillStyle = "#fff0cf"; c.fillRect(0, p * ph + 2, W, 2); c.globalAlpha = 1;
    }
  });
}
export function noiseFill(c: CanvasRenderingContext2D, w: number, h: number, n: number, seed: number, a = 0.05) { const r = rng(seed); for (let i = 0; i < n; i++) { c.globalAlpha = a * r(); c.fillStyle = r() > 0.5 ? "#7a5230" : "#ffffff"; const x = r() * w, y = r() * h; c.fillRect(x, y, 1 + r() * 6, 1 + r() * 1.5); } c.globalAlpha = 1; }

/** Nét sáp: chấm hạt theo đường, vẽ tiếp được từ a→b (0..1) để thấy nét chạy ra. */
export type Stroke = { pts: [number, number][]; color: string; w: number };
export function resample(pts: [number, number][], step = 3) { const o: [number, number][] = [pts[0]!]; for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1]!, [x1, y1] = pts[i]!; const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step)); for (let k = 1; k <= n; k++) o.push([mix(x0, x1, k / n), mix(y0, y1, k / n)]); } return o; }
export function crayon(c: CanvasRenderingContext2D, s: Stroke, a = 0, b = 1, alpha = 0.5) {
  const p = resample(s.pts); c.fillStyle = s.color; const i0 = Math.floor(a * p.length), i1 = Math.floor(b * p.length);
  for (let i = i0; i < i1; i++) { const r = rng(i * 977 + p.length); const [x, y] = p[i]!; for (let k = 0; k < 9; k++) { const an = r() * 6.28, q = Math.sqrt(r()) * s.w * 0.5; c.globalAlpha = alpha * (0.35 + 0.65 * r()); const z = 1.6 + r() * s.w * 0.3; c.fillRect(x + Math.cos(an) * q, y + Math.sin(an) * q, z, z); } }
  c.globalAlpha = 1;
}
export const arcPts = (x: number, y: number, rx: number, ry: number, a0: number, a1: number, n = 48, wob = 0): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = mix(a0, a1, i / n); const k = 1 + wob * Math.sin(a * 3 + 1) + wob * 0.6 * Math.sin(a * 5); return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]; });

/** Bóng chạm mềm: tất cả của một cảnh trong một lần vẽ. [x, z, rx, rz, độ đậm, y?] */
let blobT: THREE.Texture | null = null;
export function contact(parent: THREE.Object3D, list: [number, number, number, number, number, number?][]) {
  blobT ??= canvas(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.45, "rgba(255,255,255,.62)"); g.addColorStop(0.75, "rgba(255,255,255,.18)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const gs = list.map(([x, z, rx, rz, a, y]) => { const g = new THREE.PlaneGeometry(rx * 2, rz * 2); g.rotateX(-Math.PI / 2); g.translate(x, (y ?? 0) + 0.012, z); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array([1, 1, 1, a, 1, 1, 1, a, 1, 1, 1, a, 1, 1, 1, a]), 4)); return g; });
  const m = new THREE.Mesh(mergeGeometries(gs)!, new THREE.MeshBasicMaterial({ color: 0x3a1c10, map: blobT, transparent: true, depthWrite: false, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 })); m.renderOrder = 1; parent.add(m); return m;
}
