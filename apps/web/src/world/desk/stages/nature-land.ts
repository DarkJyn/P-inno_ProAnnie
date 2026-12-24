/**
 * Khối đất cắt rời đặt trên khay gỗ tiện: MỘT lưới liền từ mặt đất, qua mép bo, xuống vách cắt.
 * Ranh giới cỏ / cát / tuyết / các lớp đất tính theo từng điểm ảnh từ một tấm trường khoảng cách,
 * nên mép luôn cong mượt dù lưới thưa.
 */
import * as THREE from "three";
import { V, craft, clamp, mix, woodTex } from "../kit";
import { airy, type Air, type Slices } from "./nature-air";

/** Bốn trường tại một điểm trên mặt đất. */
export interface Ground {
  height: number;
  /** > 0: có cỏ. */
  grass: number;
  /** > 0: lối đi, bãi đất. */
  path: number;
  /** > 0: tuyết đỉnh núi. */
  snow: number;
}

export interface LandShape {
  /** Nửa bề ngang và nửa bề sâu. */
  a: number;
  b: number;
  /** Độ vuông của viền: 2 = bầu dục, càng lớn càng vuông. */
  n: number;
  ground(x: number, z: number): Ground;
  /** Mặt nước, nếu có. */
  level?: number;
  /** Hõm đất tròn miệng ở mép trước, vành cỏ ôm quanh: [x tâm, tâm cách mép, nửa bề ngang, nửa bề sâu]. */
  bowl?: [number, number, number, number];
  /** Bóng mềm vẽ sẵn dưới khóm cây mảnh: [x, z, nửa bề ngang, nửa bề sâu]. Thân cây chỉ rộng vài ô của bản đồ bóng nên đổ bóng thật sẽ ra sọc. */
  shades?: [number, number, number, number][];
  colors: { grass: [number, number]; bare: number; path: number; rock: number; soil: [number, number, number] };
}

/** Đáy khối đất, nằm trong lòng khay. */
export const FLOOR = 0.2;
const BEVEL = 0.1;
const SHADES = 3;

type Pt2 = [number, number];

/** Viền chia đều theo chiều dài cung. Trả về điểm và pháp tuyến hướng ra. */
export function outline(a: number, b: number, n: number, count: number): { p: Pt2[]; out: Pt2[] } {
  const N = 2048;
  const at = (t: number): Pt2 => {
    const c = Math.cos(t);
    const s = Math.sin(t);
    return [a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n)];
  };
  const dense = Array.from({ length: N + 1 }, (_, i) => at((i / N) * Math.PI * 2));
  const len = [0];
  for (let i = 1; i <= N; i++) len.push(len[i - 1]! + Math.hypot(dense[i]![0] - dense[i - 1]![0], dense[i]![1] - dense[i - 1]![1]));
  const p: Pt2[] = [];
  const out: Pt2[] = [];
  let k = 1;
  for (let i = 0; i < count; i++) {
    const want = (i / count) * len[N]!;
    while (len[k]! < want) k++;
    const u = (want - len[k - 1]!) / (len[k]! - len[k - 1]! || 1);
    const x = mix(dense[k - 1]![0], dense[k]![0], u);
    const z = mix(dense[k - 1]![1], dense[k]![1], u);
    p.push([x, z]);
    const gx = (Math.sign(x) * (Math.abs(x) / a) ** (n - 1)) / a;
    const gz = (Math.sign(z) * (Math.abs(z) / b) ** (n - 1)) / b;
    const l = Math.hypot(gx, gz) || 1;
    out.push([gx / l, gz / l]);
  }
  return { p, out };
}

/** Nối các vòng điểm thành lưới; vòng đầu có thể chụm về một điểm. */
function stitch(rings: number, segs: number): number[] {
  const idx: number[] = [];
  for (let r = 0; r < rings - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const p = r * segs + s;
      const q = r * segs + ((s + 1) % segs);
      idx.push(p, q, p + segs, q, q + segs, p + segs);
    }
  }
  return idx;
}

function* landGeometry(shape: LandShape, segs: number, rings: number, rows: number): Slices<THREE.BufferGeometry> {
  const { p, out } = outline(shape.a, shape.b, shape.n, segs);
  const pos: number[] = [];
  const h = (x: number, z: number) => shape.ground(x, z).height;
  const inset = 1 - BEVEL / Math.min(shape.a, shape.b);
  for (let r = 0; r < rings; r++) {
    // vòng đầu chụm hẳn về một điểm, không để lại lỗ kim giữa khay
    const k = (r / (rings - 1)) * inset;
    for (let s = 0; s < segs; s++) {
      const x = p[s]![0] * k;
      const z = p[s]![1] * k;
      pos.push(x, h(x, z), z);
    }
    if (r % 8 === 7) yield;
  }
  const ARC = 4;
  const lip = p.map(([x, z]) => h(x * inset, z * inset));
  for (let i = 1; i <= ARC + rows; i++) {
    for (let s = 0; s < segs; s++) {
      const [x, z] = p[s]!;
      const [nx, nz] = out[s]!;
      const top = lip[s]!;
      const f = Math.min(1, i / ARC) * (Math.PI / 2);
      const pull = BEVEL * (1 - Math.sin(f));
      const edge = top - BEVEL * (1 - Math.cos(f));
      const y = i <= ARC ? edge : mix(edge, FLOOR, (i - ARC) / rows);
      pos.push(x - nx * pull, Math.max(FLOOR, y), z - nz * pull);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(stitch(rings + ARC + rows, segs));
  g.computeVertexNormals();
  return g;
}

/** Tấm trường khoảng cách phủ lên mặt đất: R cỏ, G lối đi, B tuyết, A độ cao. */
function* fieldTexture(shape: LandShape): Slices<THREE.DataTexture> {
  const W = 224;
  const H = 144;
  const data = new Uint16Array(W * H * 4);
  const half = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < H; j++) {
    if (j % 24 === 23) yield;
    for (let i = 0; i < W; i++) {
      const g = shape.ground(((i + 0.5) / W - 0.5) * 2 * shape.a, ((j + 0.5) / H - 0.5) * 2 * shape.b);
      const k = (j * W + i) * 4;
      data[k] = half(clamp(g.grass, -2, 2));
      data[k + 1] = half(clamp(g.path, -2, 2));
      data[k + 2] = half(clamp(g.snow, -2, 2));
      data[k + 3] = half(g.height);
    }
  }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export interface Land {
  mesh: THREE.Mesh;
  field: THREE.DataTexture;
  /** Độ cao mặt đất. */
  height(x: number, z: number): number;
}

export function* makeLand(shape: LandShape, air: Air, o: { segs?: number; rings?: number; rows?: number } = {}): Slices<Land> {
  const field = yield* fieldTexture(shape);
  const c = shape.colors;
  const uniform = (hex: number) => ({ value: new THREE.Color(hex) });
  const material = airy(craft({ vc: false, rough: 0.9, grain: 0.07, bump: 0, freq: 6, rim: 0.2 }), air, {
    extra: {
      key: "land",
      uniforms: {
        uField: { value: field },
        uSpan: { value: new THREE.Vector3(shape.a * 2, shape.b * 2, shape.level ?? -9) },
        uBowl: { value: new THREE.Vector4(...(shape.bowl ?? [0, 0, 0, 0])) },
        uShade: { value: Array.from({ length: SHADES }, (_, i) => new THREE.Vector4(...(shape.shades?.[i] ?? [0, -99, 1, 1]))) },
        uGrassA: uniform(c.grass[0]),
        uGrassB: uniform(c.grass[1]),
        uBare: uniform(c.bare),
        uPath: uniform(c.path),
        uRock: uniform(c.rock),
        uSoilA: uniform(c.soil[0]),
        uSoilB: uniform(c.soil[1]),
        uSoilC: uniform(c.soil[2]),
      },
      head: `uniform sampler2D uField; uniform vec3 uSpan, uGrassA, uGrassB, uBare, uPath, uRock, uSoilA, uSoilB, uSoilC; uniform vec4 uBowl; uniform vec4 uShade[${SHADES}];
float soft(float d, float w) { return smoothstep(-w, w, d); }`,
      color: `vec4 fd = texture2D(uField, vObj.xz / uSpan.xy + .5);
float down = max(0., fd.a - vObj.y);
float wob = sin(vObj.x * 3.1 + vObj.z * 2.3) * .5 + sin(vObj.x * 7.3 - vObj.z * 5.1 + 1.) * .3 + gN * .5;
// mặt trên
vec3 bare = mix(uBare, uRock, smoothstep(.35, .75, fd.a - max(uSpan.z, .9) + wob * .06));
bare = mix(bare, bare * vec3(.72, .8, .82), soft(uSpan.z - fd.a + .02, .05));
// đáy nước sơn xanh dần theo độ sâu: nước giữ được trong veo mà vật bên trong vẫn nổi rõ màu
bare = mix(bare, vec3(.32, .66, .74), .8 * smoothstep(.08, .8, uSpan.z - fd.a));
vec3 turf = mix(uGrassA, uGrassB, smoothstep(-.55, .7, sin(vObj.x * 1.1 + 1.7) * sin(vObj.z * 1.6 + vObj.x * .5) + gN * .35));
vec3 top = mix(bare, turf, soft(fd.r + gN * .07, .022));
top *= 1. - .22 * smoothstep(.09, .0, abs(fd.r + gN * .07 + .05)) * step(fd.r, .02);
for (int i = 0; i < ${SHADES}; i++) {
  vec2 off = (vObj.xz - uShade[i].xy) / uShade[i].zw;
  top *= mix(vec3(1.), vec3(.46, .6, .5), exp(-dot(off, off) * 1.6));
}
top = mix(top, uPath, soft(fd.g + gN * .06, .03));
top = mix(top, vec3(.95, .96, .98), soft(fd.b + gN * .06, .025));
// vách cắt: thảm cỏ rủ xuống, rồi tới các lớp đất
float s1 = down - (.52 + .07 * wob), s2 = down - (1.02 + .08 * wob);
vec3 cut = mix(mix(uSoilA, uSoilB, soft(s1, .03)), uSoilC, soft(s2, .03));
float hang = mix(.1, .15, soft(fd.r, .16)) + .035 * sin(vObj.x * 6.3 + vObj.z * 5.) + .02 * sin(vObj.x * 13. - vObj.z * 11.);
float turfLeft = hang - down;
if (uBowl.z > 0.) {
  // trải phẳng mặt cỏ và vách thành một tờ: hõm đất là hình tròn trên tờ đó, hoà cong vào mép cỏ rủ
  vec2 at = vec2(vObj.x - uBowl.x, uSpan.y * .5 - vObj.z - down - uBowl.y) / uBowl.zw;
  float rimAway = (length(at) - 1. + .035 * sin(atan(at.y, at.x) * 7. + .8)) * min(uBowl.z, uBowl.w);
  float h = saturate(.5 + .5 * (rimAway - turfLeft) / .12);
  turfLeft = mix(rimAway, turfLeft, h) - .12 * h * (1. - h);
}
float under = -turfLeft;
cut *= 1. - .38 * smoothstep(.16, .0, under);
diffuseColor.rgb *= mix(top, cut, soft(under, .012));`,
    },
  });
  // tấm trường nằm trong uniform nên disposeTree không thấy: đi theo vật liệu của nó
  material.addEventListener("dispose", () => field.dispose());
  const mesh = new THREE.Mesh(yield* landGeometry(shape, o.segs ?? 136, o.rings ?? 30, o.rows ?? 5), material);
  mesh.receiveShadow = true;
  // đổ bóng bằng bản lưới thưa hơi lún xuống: rẻ bằng một phần mười, và không tự đổ sọc lên mặt đất
  const caster = new THREE.Mesh((yield* landGeometry(shape, 56, 15, 1)).translate(0, -0.1, 0), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  caster.castShadow = true;
  caster.userData.ghost = true;
  caster.raycast = () => {};
  mesh.add(caster);
  return { mesh, field, height: (x, z) => shape.ground(x, z).height };
}

/**
 * Khối nước như nhựa trong đổ khuôn: nhìn xuyên được từ mặt trên lẫn vách cắt. Bờ có viền bọt lấy từ độ sâu thật.
 * uSpark: nắng lấp lánh trên mặt nước.
 */
export function makeWater(shape: LandShape, land: Land, air: Air, tint: { shallow: number; deep: number; clear: number; wall: number }) {
  const level = shape.level!;
  const segs = 144;
  const { p, out } = outline(shape.a, shape.b, shape.n, segs);
  const pos: number[] = [];
  const R = 0.06;
  const GAP = 0.02;
  const ring = (pull: number, y: number, k = 1) => {
    for (let s = 0; s < segs; s++) pos.push((p[s]![0] - out[s]![0] * pull) * k, y, (p[s]![1] - out[s]![1] * pull) * k);
  };
  ring(GAP + R, level, 0);
  ring(GAP + R, level, 0.5);
  ring(GAP + R, level);
  for (const f of [0.35, 0.7, 1.05, 1.57]) ring(GAP + R * (1 - Math.sin(f)), level - R * (1 - Math.cos(f)));
  ring(GAP, mix(level, FLOOR, 0.4));
  ring(GAP, FLOOR);
  const rings = pos.length / 3 / segs;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(stitch(rings, segs));
  g.computeVertexNormals();
  const spark = { value: 0 };
  const stir = { value: 0.35 };
  /** Vùng nước bé chọn được: tâm x, z và nửa bề ngang, dọc; `call` = độ hiện, độ mời. */
  const pool = { value: new THREE.Vector4(0, 0, 1, 1) };
  const call = { value: new THREE.Vector2() };
  const material = airy(craft({ vc: false, rough: 0.16, grain: 0, bump: 0, rim: 0.12, rimColor: 0xd8f6ff, env: 1.5 }), air, {
    bare: true,
    extra: {
      key: "water",
      uniforms: {
        uField: { value: land.field },
        uSpan: { value: V(shape.a * 2, shape.b * 2, level) },
        uShallow: { value: new THREE.Color(tint.shallow) },
        uDeep: { value: new THREE.Color(tint.deep) },
        uEdge: { value: shape.n },
        uClear: { value: tint.clear },
        uWall: { value: tint.wall },
        uSpark: spark,
        uStir: stir,
        uPool: pool,
        uCall: call,
      },
      head: "uniform sampler2D uField; uniform vec3 uSpan, uShallow, uDeep; uniform float uEdge, uClear, uWall, uSpark, uStir; uniform vec4 uPool; uniform vec2 uCall; float wTop, wLoop, wRound; vec2 wSlope;",
      color: `vec4 fd = texture2D(uField, vObj.xz / uSpan.xy + .5);
float depth = max(0., uSpan.z - fd.a);
wTop = step(uSpan.z - .012, vObj.y);
float murk = smoothstep(.0, .75, wTop > .5 ? depth : uSpan.z - vObj.y + .12);
diffuseColor.rgb *= mix(uShallow, uDeep, murk);
float t = uTime * .55;
wSlope = vec2(cos(vObj.x * 3.1 + vObj.z * 1.7 + t * 2.) + .7 * cos(vObj.x * 5.3 - vObj.z * 4.1 - t * 2.7), cos(vObj.z * 4.3 - vObj.x * 1.3 + t * 1.8) + .7 * cos(vObj.z * 6.7 + vObj.x * 3.7 - t * 2.3)) * uStir;
float lace = depth - .045 - .02 * sin(uTime * 1.1 + vObj.x * 2. + vObj.z * 3.) - .018 * sin(vObj.x * 9. + vObj.z * 7.);
float foam = wTop * (smoothstep(.03, .0, lace) * .8 + .35 * smoothstep(max(.018, fwidth(lace) * 1.5), .0, abs(lace - .075)));
// viền bọt tan trước khi chạm vách cắt, không thò gai trắng ở góc
vec2 cutAt = pow(abs(vObj.xz) / (uSpan.xy * .5), vec2(uEdge));
foam *= smoothstep(.97, .82, cutAt.x + cutAt.y);
wLoop = wRound = 0.;
if (uCall.x > .001) {
  // chính mặt nước trả lời: vành vàng nằm trên sóng, gợn sáng loang từ giữa ra
  vec2 off = (vObj.xz - uPool.xy) / uPool.zw;
  float far = length(off) + .01 * sin(atan(off.y, off.x) * 3. + uTime * 1.7);
  float px = fwidth(far) * 1.1;
  // vành dày đều trên màn hình như vòng gỗ, dù mặt nước nằm nghiêng
  float band = clamp(length(vec2(dFdx(far), dFdy(far))) / max(1e-5, length(dFdx(vObj.xz))) * .064, .055, .22);
  float inPool = wTop * uCall.x * smoothstep(1.05, .97, far);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .84, .95), inPool * (.62 + .3 * uCall.y));
  float wave = abs(fract(far * 2.4 - uTime * .42) - .5) / 2.4;
  foam = max(foam, inPool * smoothstep(.042 + px, .042 - px, .5 / 2.4 - wave) * smoothstep(.1, .35, far) * smoothstep(1., .8, far) * (.8 + .2 * uCall.y));
  wLoop = wTop * uCall.x * smoothstep(band + px, band - px, abs(far - 1.));
  // khối tròn: sườn quay về đèn sáng, sườn quay về bé sẫm
  wRound = clamp((far - 1.) / band, -1., 1.) * clamp(-1.6 * off.y / max(far, .01), -1., 1.);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.96, .98, .97), foam);
  foam = max(foam, max(wLoop, inPool * .9));
} else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.96, .98, .97), foam);
diffuseColor.a = max(foam, mix(uClear, .93, murk * (wTop > .5 ? 1. : uWall)));`,
      normal: "normal = normalize(normal + (viewMatrix * vec4(wSlope.x, 0., wSlope.y, 0.)).xyz * .055 * wTop);",
      light: `// nhìn sượt qua góc khối thì phải xuyên nhiều nước hơn: đặc và xanh lại, không lộ thành khay phía sau
float graze = (1. - wTop) * smoothstep(.45, .95, 1. - saturate(dot(normal, normalize(vViewPosition))));
outgoingLight = mix(outgoingLight, uDeep * .8, graze * .55);
diffuseColor.a = mix(diffuseColor.a, 1., graze);
float glint = pow(saturate(dot(reflect(-normalize(cameraPosition - vAir), airN), normalize(uSunAt - vAir))), 26.);
outgoingLight += vec3(1., .84, .5) * wTop * uSpark * (glint * 1.6 + .06);
// cùng màu sơn vàng với các vòng gỗ, không để nắng và trời làm nhạt
outgoingLight = mix(outgoingLight, mix(vec3(.62, .22, .003), vec3(1.05, .47, .03), smoothstep(-.9, .7, wRound)) * (1. + .25 * uCall.y), wLoop);`,
    },
  });
  material.transparent = true;
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = 4;
  return { mesh, spark, stir, pool, call };
}

/** Khay gỗ óc chó tiện liền khối, lòng khay sâu, mép tròn. */
export function makeTray(a: number, b: number, n: number, material: THREE.Material): THREE.Mesh {
  const segs = 120;
  const { p, out } = outline(a, b, n, segs);
  const profile: Pt2[] = [
    [-0.4, 0.19], [0.03, 0.19], [0.05, 0.2], [0.075, 0.3], [0.11, 0.335], [0.17, 0.345], [0.235, 0.325], [0.275, 0.27], [0.28, 0.2], [0.24, 0.1], [0.17, 0.045], [0.14, 0.0],
  ];
  const pos: number[] = [];
  const uv: number[] = [];
  let run = 0;
  profile.forEach(([off, y], i) => {
    if (i) run += Math.hypot(off - profile[i - 1]![0], y - profile[i - 1]![1]);
    for (let s = 0; s < segs; s++) {
      const x = p[s]![0] + out[s]![0] * off;
      const z = p[s]![1] + out[s]![1] * off;
      pos.push(x, y, z);
      // vân gỗ chạy dọc theo cạnh dài
      uv.push(x * 0.2, (z + run * 1.2) * 0.2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(stitch(profile.length, segs));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function trayMaterial(air: Air): THREE.MeshStandardMaterial {
  const map = woodTex(0x7a4a30, "#3b1d10", "#b87d52", 33, 1, 512, 512);
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  return airy(craft({ map, vc: false, rough: 0.42, grain: 0.08, bump: 0, rim: 0.3 }), air, { bare: true });
}
