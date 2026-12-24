/** Chất liệu "đồ chơi" dùng chung cho cả Annie: da, tóc, len, giày khác nhau nhờ thuộc tính đỉnh, nên gộp được vào ít lệnh vẽ. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const COLORS = {
  skin: 0xffcdac, blush: 0xf9826c, hair: 0x5c3421, hairLight: 0x7d4a2e, blue: 0x3d68d2, blueDark: 0x3157b8,
  cream: 0xfdf0d8, mustard: 0xf5b935, coral: 0xe5503f, sole: 0xfbeed8, ink: 0x22110f,
} as const;

/** knit: 0 trơn, 1 len đan (toạ độ từ vị trí đỉnh), 2 bo gân (theo uv.x). */
export interface Surface {
  rough: number;
  knit?: number;
  rim?: number;
}
export type Tint = number | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color);

/** Gắn màu + chất liệu vào đỉnh; bỏ mọi thuộc tính khác để gộp được. `vary`: phần đổi theo vị trí (tay áo / thân, viền sáng). */
export function paint(g: THREE.BufferGeometry, tint: Tint, s: Surface, vary?: (p: THREE.Vector3) => { arm?: number; rim?: number }): THREE.BufferGeometry {
  for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
  const p = g.getAttribute("position"), n = g.getAttribute("normal");
  const col = new Float32Array(p.count * 3), surf = new Float32Array(p.count * 4);
  const c = new THREE.Color(), v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    if (typeof tint === "number") c.set(tint);
    else c.copy(tint(v, w.fromBufferAttribute(n, i)));
    c.toArray(col, i * 3);
    const e = vary?.(v);
    surf.set([s.rough, s.knit ?? 0, e?.arm ?? 0, e?.rim ?? s.rim ?? 0.3], i * 4);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aSurf", new THREE.BufferAttribute(surf, 4));
  if (!g.getAttribute("uv")) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
  return g;
}

/** Gộp và giải phóng các mảnh. */
export function weld(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(parts, false);
  if (!g) throw new Error("Annie: các mảnh không cùng thuộc tính");
  parts.forEach((p) => p.dispose());
  return g;
}

export interface ToyUniforms {
  /** Tóc đuổi theo đầu: xy = lệch x/z của đuôi tóc. */
  uSway: { value: THREE.Vector2 };
  /** Búi tóc nảy. */
  uBun: { value: THREE.Vector2 };
}
export interface SleeveAxis {
  shoulder: THREE.Vector3;
  dir: THREE.Vector3;
}

const SWAY_VERTEX = `#include <begin_vertex>
#ifdef HAIR
{ float tail = smoothstep(.25,-.95,position.y); float bun = smoothstep(.95,1.35,position.y);
  transformed.xz += uSway*tail*tail; transformed.xy += uBun*bun; }
#endif`;

export function toyMaterial(kind: "body" | "head" | "hair", uniforms: ToyUniforms, sleeve?: SleeveAxis): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  if (kind === "hair") m.defines = { ...m.defines, HAIR: "" };
  if (kind === "body") m.defines = { ...m.defines, KNIT: "" };
  const S = sleeve?.shoulder ?? new THREE.Vector3(), D = sleeve?.dir ?? new THREE.Vector3(0, -1, 0);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { uShoulder: { value: S }, uArm: { value: D } });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aSurf; varying vec4 vSurf; varying vec3 vObj; varying vec2 vPart; uniform vec2 uSway,uBun;")
      .replace("#include <begin_vertex>", `${SWAY_VERTEX}\nvSurf=aSurf; vObj=position; vPart=uv;`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec4 vSurf; varying vec3 vObj; varying vec2 vPart; uniform vec3 uShoulder,uArm;
#ifdef KNIT
// Một mũi len: hai cánh chữ V xếp chồng.
float stitch(vec2 q){ float x=abs(fract(q.x)-.5)*2.; float y=fract(q.y-x*.55);
  float a=1.-pow(abs(x-.5)*2.,2.4); float b=1.-pow(abs(y*2.-1.),2.6); return a*(.35+.65*b); }
float rib(float u){ return .5+.5*cos(u*6.28318); }
vec2 wrapD(vec2 d,float n){ d.x-=n*floor(d.x/n+.5); return d; }
// xyz: độ cao tại điểm và tại hai điểm lân cận trên màn hình
vec3 heights(vec2 q,vec2 dx,vec2 dy){ return vec3(stitch(q),stitch(q+dx),stitch(q+dy)); }
#endif`)
      .replace("#include <color_fragment>", `#include <color_fragment>
#ifdef KNIT
vec3 woolH=vec3(0.); float woolK=0.;
if(vSurf.y>.5){
  if(vSurf.y>1.5){ float u=vPart.x; float d1=dFdx(u),d2=dFdy(u); woolH=vec3(rib(u),rib(u+d1),rib(u+d2)); woolK=1.-smoothstep(.25,.6,length(vec2(d1,d2))); }
  else {
    vec2 qt=vec2(atan(vObj.x,vObj.z)/6.28318*30., vObj.y*9.2);
    vec3 o=vec3(abs(vObj.x),vObj.yz)-uShoulder; float al=dot(o,uArm); vec3 r=o-uArm*al;
    vec3 e1=normalize(cross(uArm,vec3(0.,0.,1.))), e2=cross(uArm,e1);
    vec2 qa=vec2(atan(dot(r,e1),dot(r,e2))/6.28318*10., -al*9.2);
    float k=smoothstep(.35,.65,vSurf.z);
    vec2 tx=wrapD(dFdx(qt),30.), ty=wrapD(dFdy(qt),30.), ax=wrapD(dFdx(qa),10.), ay=wrapD(dFdy(qa),10.);
    woolH=mix(heights(qt,tx,ty),heights(qa,ax,ay),k);
    vec2 fw=mix(vec2(length(tx),length(ty)),vec2(length(ax),length(ay)),k);
    woolK=1.-smoothstep(.28,.7,max(fw.x,fw.y));
  }
  diffuseColor.rgb*=mix(1.,.74+.36*woolH.x,woolK);
}
#endif`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vSurf.x;")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
#ifdef KNIT
if(woolK>0.){ vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); vec2 dh=(woolH.yz-woolH.x)*.03*woolK;
  vec3 r1=cross(sy,normal), r2=cross(normal,sx); float d=dot(sx,r1);
  normal=normalize(abs(d)*normal-sign(d)*(dh.x*r1+dh.y*r2)); }
#endif`)
      // Viền sáng ấm ở mép, như nhựa mềm bắt nắng
      .replace("#include <opaque_fragment>", `float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.8);
outgoingLight += vSurf.w*fr*(diffuseColor.rgb*.8+.06)*vec3(1.,.82,.66);
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `annie-toy-${kind}`;
  return m;
}

/** Bóng đổ của tóc phải lệch cùng tóc, nếu không sẽ thấy sọc. */
export function hairDepthMaterial(uniforms: ToyUniforms): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.defines = { ...m.defines, HAIR: "" };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform vec2 uSway,uBun;")
      .replace("#include <begin_vertex>", SWAY_VERTEX);
  };
  m.customProgramCacheKey = () => "annie-hair-depth";
  return m;
}

/** Tiện xoay quanh trục đứng. Hồ sơ viết từ dưới lên = mặt ngoài. `ribs` > 0: uv.x đếm số gân. */
export function turned(profile: readonly (readonly [number, number])[], seg: number, ribs = 0, detail = 4): THREE.BufferGeometry {
  const v = profile.map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(v).getPoints(profile.length * detail), seg);
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (ribs || 1));
  return g;
}

/** Ngôi sao phồng như gối, đầu cánh tròn; mặt trước hướng +z, lưng nằm ở z = 0. */
export function puffyStar(R: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const pts = Array.from({ length: 10 }, (_, i) => {
    const q = i % 2 ? R * 0.56 : R, a = (i * Math.PI) / 5 + Math.PI / 2;
    return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q);
  });
  pts.forEach((p, i) => {
    const k = i % 2 ? 0.25 : 0.42;
    const a = p.clone().lerp(pts[(i + 9) % 10]!, k), b = p.clone().lerp(pts[(i + 1) % 10]!, k);
    if (i) s.lineTo(a.x, a.y);
    else s.moveTo(a.x, a.y);
    s.quadraticCurveTo(p.x, p.y, b.x, b.y);
  });
  s.closePath();
  const C = 50;
  const edge = s.getSpacedPoints(C).slice(0, C);
  const rings: [number, number][] = [[0.96, 0], [1, 0.25], [0.985, 0.48], [0.93, 0.68], [0.76, 0.86], [0.4, 0.98]];
  const pos: number[] = [], idx: number[] = [];
  for (const [k, h] of rings) for (const e of edge) pos.push(e.x * k, e.y * k, h * depth);
  pos.push(0, 0, depth);
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < C; i++) {
    const a = r * C + i, b = r * C + ((i + 1) % C);
    idx.push(a, b, a + C, b, b + C, a + C);
  }
  const last = (rings.length - 1) * C;
  for (let i = 0; i < C; i++) idx.push(last + i, last + ((i + 1) % C), rings.length * C);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Lật gương qua mặt phẳng x = 0, giữ đúng mặt ngoài. */
export function mirrorX(g: THREE.BufferGeometry) {
  g.scale(-1, 1, 1);
  // scale() đã lật pháp tuyến theo ma trận; còn phải lật chiều tam giác
  const idx = g.getIndex()!;
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i);
    idx.setX(i, idx.getX(i + 1));
    idx.setX(i + 1, a);
  }
}
