/**
 * "Không khí" của tiểu cảnh: nắng, đêm, hoàng hôn, tuyết phủ, gió, chớp. Mọi vật liệu trong tiểu cảnh dùng chung một bộ
 * uniform nên cả cảnh đổi sáng tối cùng lúc, không phải thêm đèn (thêm đèn là three biên dịch lại mọi shader, khựng máy).
 */
import * as THREE from "three";
import { V } from "../kit";
import { toyMaterial } from "../props/material";

export function createAir() {
  return {
    uTime: { value: 0 },
    /** 0 = ngày, 1 = đêm. */
    uNight: { value: 0 },
    /** Ánh cam lúc hoàng hôn. */
    uWarm: { value: 0 },
    uFlash: { value: 0 },
    /** Tuyết phủ trên mọi mặt ngửa lên trời. */
    uSnow: { value: 0 },
    uWet: { value: 0 },
    uWind: { value: 0 },
    uSunAt: { value: V(-2, 5, 0) },
    uSunGlow: { value: 0 },
    uMoonAt: { value: V(2, 5, 0) },
    /** Lúc đố: cả khay dịu xuống 0..1, chỉ quanh ba vật bé chọn được là còn sáng. */
    uHush: { value: 0 },
    /** Quả cầu sáng quanh từng vật chọn (toạ độ thế giới, bán kính). */
    uAsk: { value: Array.from({ length: ASKED }, () => new THREE.Vector4(0, -99, 0, 0.01)) },
    /** Vật thứ i đang được mời nhìn 0..1. */
    uLit: { value: V() },
  };
}
export type Air = ReturnType<typeof createAir>;

/** Số vật bé chọn được nhiều nhất trong một câu đố: quá ba thì bé rối. */
export const ASKED = 3;

/** Việc dựng cảnh chia thành lát mỏng: mỗi `yield` là một chỗ được phép dừng, nhường máy vẽ khung hình kế tiếp. */
export type Slices<T> = Generator<void, T, void>;

/** Làm một mạch cho xong, khi không còn chờ được nữa. */
export function atOnce<T>(work: Slices<T>): T {
  for (;;) {
    const r = work.next();
    if (r.done) return r.value;
  }
}

const sculpted = new Map<string, THREE.BufferGeometry>();
/**
 * Hình đất nặn tốn vài chục mili giây một khối: nặn một lần, câu hỏi sau dùng lại.
 * Rời cảnh vẫn được `dispose` như thường: chỉ bản trên card đồ hoạ mất đi, lần vẽ sau three tự nạp lại.
 */
export function kept(key: string, sculpt: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = sculpted.get(key);
  if (!g) sculpted.set(key, (g = sculpt()));
  return g;
}

export interface AirOptions {
  /** Đung đưa theo gió: chân cố định ở độ cao này (toạ độ vật), biên độ theo bình phương độ cao. */
  sway?: { from: number; amount: number };
  /** Vật tự sáng (mặt trời, trăng, sao): không bị đêm làm tối. */
  glows?: boolean;
  /** Không để tuyết bám. */
  bare?: boolean;
  /** Shader thêm: khai báo, màu nền (sau <color_fragment>), đỉnh (sau <begin_vertex>), màu cuối. */
  extra?: { key: string; uniforms?: Record<string, THREE.IUniform>; vertexHead?: string; vertex?: string; head?: string; color?: string; normal?: string; light?: string };
}

const VERTEX_HEAD = `#include <common>
varying vec3 vAir;
uniform float uTime, uWind;`;

const VERTEX_WORLD = `vec4 airP = vec4(transformed, 1.);
#ifdef USE_INSTANCING
airP = instanceMatrix * airP;
#endif
vAir = (modelMatrix * airP).xyz;
#include <project_vertex>`;

const FRAGMENT_HEAD = `#include <common>
varying vec3 vAir;
uniform float uTime, uNight, uWarm, uFlash, uSnow, uWet, uSunGlow;
uniform vec3 uSunAt, uMoonAt, uLit;
uniform float uHush;
uniform vec4 uAsk[${ASKED}];`;

const SNOW = `float snowLie = smoothstep(.0, .2, uSnow * 1.25 - 1.25 + smoothstep(.22, .75, airN.y + gN * .3));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.9, .94, 1.), snowLie);`;

const LIGHT = `vec3 toSun = normalize(uSunAt - vAir);
float sunLit = saturate(dot(airN, toSun) * .75 + .25);
outgoingLight += diffuseColor.rgb * vec3(1., .74, .4) * sunLit * uSunGlow * .42;
outgoingLight *= mix(vec3(1.), vec3(1.12, .8, .62), uWarm);
float moonLit = saturate(dot(airN, normalize(uMoonAt - vAir)) * .7 + .3);
vec3 dusk = outgoingLight * vec3(.15, .22, .42) + diffuseColor.rgb * vec3(.2, .29, .5) * moonLit * 1.15;
outgoingLight = mix(outgoingLight, dusk, uNight);
outgoingLight += diffuseColor.rgb * vec3(.75, .8, 1.) * uFlash * .5;
if (uHush > .001) {
  float seen = 0., called = 0.;
  for (int i = 0; i < ${ASKED}; i++) {
    float away = distance(vAir, uAsk[i].xyz) / uAsk[i].w;
    seen = max(seen, smoothstep(1.5, .8, away));
    called = max(called, uLit[i] * smoothstep(1.4, .5, away));
  }
  outgoingLight *= mix(vec3(1.), mix(vec3(.66, .69, .78), vec3(1.06), seen), uHush);
  outgoingLight += diffuseColor.rgb * vec3(1., .88, .6) * called * uHush * .3;
}`;

/** Gắn không khí vào một vật liệu `craft` (hoặc bản sao vật liệu đồ chơi). Trả về chính vật liệu đó. */
export function airy<M extends THREE.MeshStandardMaterial>(m: M, air: Air, o: AirOptions = {}): M {
  const inner = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  const x = o.extra;
  // vật tự sáng giữ đúng màu đã pha: ánh xạ ACES làm vàng ngả xám
  if (o.glows) m.toneMapped = false;
  m.onBeforeCompile = (s, r) => {
    inner.call(m, s, r);
    Object.assign(s.uniforms, air, x?.uniforms);
    const sway = o.sway
      ? `{ float up = max(0., transformed.y - ${o.sway.from.toFixed(3)});
vec4 root = vec4(0., 0., 0., 1.);
#ifdef USE_INSTANCING
root = instanceMatrix * root;
#endif
transformed.x += up * up * ${o.sway.amount.toFixed(4)} * (uWind * (1.1 + .55 * sin(uTime * 3.1 + root.x * 1.3)) + .12 * sin(uTime * .9 + root.x * 2.)); }`
      : "";
    s.vertexShader = s.vertexShader
      .replace("#include <common>", VERTEX_HEAD + (x?.vertexHead ?? ""))
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n${x?.vertex ?? ""}\n${sway}`)
      .replace("#include <project_vertex>", VERTEX_WORLD);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", FRAGMENT_HEAD + "\n" + (x?.head ?? ""))
      // thớ của craft (gN) tính ngay sau <color_fragment>, nên màu riêng chèn trước bước độ nhám
      .replace("#include <alphamap_fragment>", `${x?.color ?? ""}\ndiffuseColor.rgb *= 1. - .16 * uWet;\n#include <alphamap_fragment>`)
      .replace("#include <emissivemap_fragment>", `${x?.normal ?? ""}\nvec3 airN = inverseTransformDirection(normal, viewMatrix);\n${o.bare || o.glows ? "" : SNOW}\n#include <emissivemap_fragment>`)
      .replace("#include <opaque_fragment>", `${o.glows ? "" : LIGHT}\n${x?.light ?? ""}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${key}|air${o.sway ? `s${o.sway.from}/${o.sway.amount}` : ""}${o.glows ? "g" : ""}${o.bare ? "b" : ""}${x?.key ?? ""}`;
  return m;
}

/** Bản sao vật liệu đất nặn của bộ đồ vật, có thêm không khí (vật liệu gốc dùng chung, không được sửa). */
export function airyToy(air: Air, o: AirOptions = {}): THREE.MeshStandardMaterial {
  const base = toyMaterial();
  const m = base.clone();
  m.onBeforeCompile = base.onBeforeCompile;
  m.customProgramCacheKey = base.customProgramCacheKey;
  return airy(m, air, o);
}

/** Quầng sáng mềm quanh vật phát sáng: tấm tròn quay mặt về máy quay, tự tan ở rìa, không ảnh. */
export function halo(color: number, size: number, power = 1): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uSize: { value: size }, uPower: { value: power } },
      vertexShader: `uniform float uSize; varying vec2 vQ; void main() { vQ = position.xy;
vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uSize * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }`,
      fragmentShader: `uniform vec3 uColor; uniform float uPower; varying vec2 vQ; void main() {
float r = length(vQ); float a = pow(max(0., 1. - r), 2.6) * uPower;
gl_FragColor = vec4(uColor, a + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255. * step(.001, a)); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  m.userData.ghost = true;
  m.raycast = () => {};
  m.frustumCulled = false;
  m.renderOrder = 3;
  return m;
}

/** Đàn vật nhỏ cùng hình (giọt mưa, bông tuyết, hơi nước, sao): một lệnh vẽ. Vật chưa đặt trong khung này thì ẩn. */
export class Swarm {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, "YXZ");
  private s = V();
  private p = V();

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, readonly max: number, tinted = false) {
    this.mesh = new THREE.InstancedMesh(geometry, material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (tinted) this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3).setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.raycast = () => {};
    this.mesh.userData.ghost = true;
  }
  begin(): this {
    this.n = 0;
    return this;
  }
  put(x: number, y: number, z: number, scale: number | [number, number, number], rx = 0, ry = 0, rz = 0, tint?: THREE.Color): void {
    if (this.n >= this.max) return;
    if (typeof scale === "number") {
      if (scale < 0.004) return;
      this.s.setScalar(scale);
    } else {
      if (scale[0] < 0.004) return;
      this.s.set(...scale);
    }
    this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s);
    this.mesh.setMatrixAt(this.n, this.m);
    if (tint) this.mesh.setColorAt(this.n, tint);
    this.n++;
  }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
