/** Bầu trời đồ chơi: vòng đồng bắc qua khay cho mặt trời và mặt trăng trượt trên đó, sao, mây bông, cầu vồng đất nặn, màn đêm. */
import * as THREE from "three";
import { Parts, V, clamp, craft, mix, rng, sph, ss } from "../kit";
import { Clay } from "../props/clay";
import { slab, starShape, withDetail } from "../props/shapes";
import { airy, halo, kept, Swarm, type Air } from "./nature-air";

/** Vòng trời: elip dựng đứng sau khay. */
export const HOOP = { rx: 3.72, ry: 4.55, y: 0.42, z: -1.55 };
/** Điểm trên vòng trời; góc 180° = chân trời bên trái, 90° = đỉnh. */
export const onHoop = (deg: number, z = HOOP.z) => {
  const a = (deg * Math.PI) / 180;
  return V(Math.cos(a) * HOOP.rx, HOOP.y + Math.sin(a) * HOOP.ry, z);
};

/** dip: khay có nước trong, chân vòng dừng ngay dưới mặt nước chứ không để lộ đế cắm bên trong. */
export function makeHoop(air: Air, dip?: number): THREE.Mesh {
  const low = dip === undefined ? 0 : (Math.asin((dip - 0.06 - HOOP.y) / HOOP.ry) * 180) / Math.PI;
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 41 }, (_, i) => onHoop(mix(180 - low, low, i / 40))));
  const parts = new Parts().add(new THREE.TubeGeometry(curve, 96, 0.036, 10), 0xd9a441);
  for (const s of dip === undefined ? [-1, 1] : []) {
    parts.add(sph(0.1, 20, 14), 0xe3b252, { p: [s * HOOP.rx, HOOP.y - 0.02, HOOP.z] });
    parts.add(new THREE.CylinderGeometry(0.05, 0.075, 0.2, 18), 0xc28f38, { p: [s * HOOP.rx, HOOP.y - 0.12, HOOP.z] });
  }
  const m = parts.mesh(airy(craft({ rough: 0.3, metal: 0.55, grain: 0.04, bump: 0, rim: 0.4 }), air, { bare: true }), undefined, false, false);
  m.name = "vòng trời";
  return m;
}

export interface Glower {
  group: THREE.Group;
  /** Phần quay được (tia nắng). */
  spin: THREE.Object3D;
  glow: ReturnType<typeof halo>;
  /** Độ rực 0..1. */
  heat: { value: number };
}

/** Mặt trời đất nặn: lõi tròn sáng, mười hai tia bầu tròn đầu, rời nhau quanh lõi. */
export function makeSun(air: Air, r = 0.5): Glower {
  const group = new THREE.Group();
  const spin = new THREE.Group();
  const shape = kept(`sun${r}`, () => {
    const lit = new THREE.Color(0xffd84f);
    const rim = new THREE.Color(0xffa526);
    const parts = new Parts().add(sph(r * 0.98, 44, 30), (p) => rim.clone().lerp(lit, ss(r * 1.05, r * 0.35, Math.hypot(p.x, p.y))), { s: [1, 1, 0.8] });
    const rays = 12;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const long = i % 2 ? 1.36 : 1.52;
      const length = r * (long - 1.19);
      const ray = new THREE.CapsuleGeometry(r * 0.1, length, 6, 14);
      // gốc tia bầu hơn ngọn
      const pos = ray.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < pos.count; v++) {
        const wide = 1 - 0.15 * clamp(pos.getY(v) / (length / 2), -1, 1);
        pos.setXYZ(v, pos.getX(v) * wide, pos.getY(v), pos.getZ(v) * wide);
      }
      const mid = r * (1.19 + long) * 0.5;
      parts.add(ray, 0xffa526, { p: [Math.cos(a) * mid, Math.sin(a) * mid, 0], r: [0, 0, a - Math.PI / 2] });
    }
    return parts.geometry();
  });
  const heat = { value: 1 };
  const mat = airy(craft({ rough: 0.65, grain: 0.05, bump: 0, rim: 0.5, rimColor: 0xffe9a0 }), air, {
    glows: true,
    extra: { key: "sun", uniforms: { uHeat: heat }, head: "uniform float uHeat;", light: "float face = saturate(dot(normal, normalize(vViewPosition)));\noutgoingLight = diffuseColor.rgb * mix(.74, 1.02, face) * mix(.86, 1., uHeat) + vec3(.09, .08, .05) * pow(face, 3.) * uHeat;\noutgoingLight *= mix(vec3(1.), vec3(1., .66, .46), uWarm);" },
  });
  const ball = new THREE.Mesh(shape, mat);
  spin.add(ball);
  const glow = halo(0xffb84a, r * 4.4, 0.5);
  glow.position.z = -0.3;
  group.add(spin, glow);
  return { group, spin, glow, heat };
}

/** Mặt trăng tròn có vết lõm nông. */
export function makeMoon(air: Air, r = 0.44, glows = true): Glower {
  const group = new THREE.Group();
  const spin = new THREE.Group();
  const shape = kept(`moon${r}`, () => {
    const holes: [number, number, number, number][] = [[-0.42, 0.34, 0.86, 0.32], [0.46, 0.16, 0.86, 0.2], [0.02, -0.52, 0.85, 0.24], [0.24, 0.62, 0.74, 0.12], [-0.62, -0.32, 0.7, 0.13], [0.6, -0.42, 0.68, 0.11], [0.06, 0.1, 1, 0.09], [-0.7, 0.1, -0.7, 0.3], [0.5, 0.3, -0.8, 0.26], [0, -0.5, -0.86, 0.22], [0.95, -0.2, -0.2, 0.2], [-0.95, 0.2, 0.2, 0.18]];
    const clay = new Clay(0xf3ead2, 0.05).ball([0, 0, 0], r);
    for (const [x, y, z, s] of holes) {
      const l = Math.hypot(x, y, z);
      clay.carve([(x / l) * r * 1.16, (y / l) * r * 1.16, (z / l) * r * 1.16], r * (s + 0.1), { k: 0.04 });
    }
    const dark = new THREE.Color(0xcfc3a6);
    const pale = new THREE.Color(0xfbf4de);
    clay.paint((p, _n, base) => void base.copy(dark).lerp(pale, ss(r * 0.9, r * 0.995, p.length())));
    return clay.geometry(r * 0.085, { cell: r * 0.11, detail: 1 });
  });
  const heat = { value: 1 };
  const mat = airy(craft({ rough: 0.85, grain: 0.08, bump: 0, rim: 0.3, rimColor: 0xfff6dc }), air, {
    glows,
    bare: true,
    extra: glows ? { key: "moon", uniforms: { uHeat: heat }, head: "uniform float uHeat;", light: "outgoingLight = diffuseColor.rgb * mix(.62, 1., saturate(dot(normal, normalize(vec3(-.45, .5, .75)))));" } : undefined,
  });
  spin.add(new THREE.Mesh(shape, mat));
  const glow = halo(0xbfd4ff, r * 3.4, 0.36);
  glow.position.z = -0.3;
  group.add(spin, glow);
  return { group, spin, glow, heat };
}

/** Sao giấy phát sáng, hiện lần lượt. */
export function makeStars(air: Air, spots: THREE.Vector3[]) {
  const g = withDetail(0.5, () => slab(starShape(0.1, 0.05, 0.02), 0.035, 0.012, 2));
  const mat = airy(craft({ vc: false, color: 0xffe48f, rough: 0.6, grain: 0, bump: 0, rim: 0 }), air, {
    glows: true,
    extra: { key: "star", light: "outgoingLight = diffuseColor.rgb;" },
  });
  const swarm = new Swarm(g, mat, spots.length);
  const r = rng(77);
  const seed = spots.map(() => [r(), r(), r()] as const);
  return {
    mesh: swarm.mesh,
    /** on 0..1: số sao đã hiện. */
    update(on: number, t: number) {
      swarm.begin();
      spots.forEach((p, i) => {
        const [a, b, c] = seed[i]!;
        const k = ss(0, 0.25, on * 1.25 - (i / spots.length) * 1);
        swarm.put(p.x, p.y, p.z, k * (0.75 + 0.7 * a) * (1 + 0.14 * Math.sin(t * (1.1 + b) + c * 9)), 0, 0, c - 0.5);
      });
      swarm.end();
    },
  };
}

/** Chỗ sao: rải đều hai bên và trên vòng trời, tránh đường đi của trăng. */
export function starSpots(count: number): THREE.Vector3[] {
  const r = rng(19);
  const out: THREE.Vector3[] = [];
  for (let i = 0; i < 900 && out.length < count; i++) {
    const p = V(mix(-3.5, 4.1, r()), mix(2.5, 5.7, r()), mix(-2.6, -1.9, r()));
    const ring = Math.hypot(p.x / HOOP.rx, (p.y - HOOP.y) / HOOP.ry);
    if (Math.abs(ring - 1) < 0.1) continue;
    if (out.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.62)) continue;
    out.push(p);
  }
  return out;
}

export interface Cloud {
  group: THREE.Group;
  mesh: THREE.Mesh;
  /** 0 trắng .. 1 xám nặng nước. */
  dark: { value: number };
  /** Đáy mây so với tâm, ở cỡ 1. */
  bottom: number;
}

/** Mây bông: nhiều cục hàn mềm thành một lưới, đáy phẳng, sẫm dần từ dưới lên khi nặng nước. */
export function makeCloud(air: Air): Cloud {
  const shape = kept("cloud", () => {
    const clay = new Clay(0xffffff, 0.2);
    const puffs: [number, number, number, number][] = [
      [0, 0.1, 0, 0.66], [0.72, -0.02, 0.05, 0.5], [-0.74, -0.04, 0.02, 0.5], [0.34, 0.44, -0.05, 0.46], [-0.32, 0.36, 0.02, 0.44],
      [1.24, -0.14, 0, 0.34], [-1.25, -0.15, 0.03, 0.33], [0.3, -0.02, 0.42, 0.42], [-0.36, -0.04, 0.4, 0.42], [0.9, 0.24, -0.1, 0.32], [-0.86, 0.22, 0, 0.3], [0.95, -0.12, 0.3, 0.3], [-0.95, -0.14, 0.28, 0.28],
    ];
    for (const [x, y, z, r] of puffs) clay.ball([x, y, z], r, { k: 0.13 });
    clay.flatten(-0.4, 0.22);
    return clay.geometry(0.075, { cell: 0.085, detail: 1 });
  });
  const dark = { value: 0 };
  const mat = airy(craft({ rough: 0.96, grain: 0.05, bump: 0.002, freq: 5, rim: 0.34, rimColor: 0xfff3e0, env: 1.15 }), air, {
    bare: true,
    extra: {
      key: "cloud",
      uniforms: { uDark: dark },
      head: "uniform float uDark;",
      color: `float low = smoothstep(.75, -.4, vObj.y);
diffuseColor.rgb = mix(vec3(.97, .955, .93), vec3(.8, .82, .86), low * .5);
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.2, .23, .31), vec3(.06, .08, .13), low), uDark * (.62 + .38 * low));`,
      light: "outgoingLight *= mix(vec3(1.), vec3(.5, .62, .86), uDark);",
    },
  });
  const mesh = new THREE.Mesh(shape, mat);
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  return { group, mesh, dark, bottom: -0.4 };
}

export const RAINBOW = [0xe5483b, 0xf08a35, 0xf6c844, 0x6fb255, 0x3fa3c9, 0x3d61b8, 0x7f56a8];

/** Cầu vồng: bảy dải đất nặn áp vào nhau, mọc dần từ trái sang phải. */
export function makeRainbow(air: Air, R = 2.55, w = 0.135) {
  const grow = { value: 0 };
  const parts = new Parts();
  RAINBOW.forEach((color, i) => {
    const r = R - i * w * 0.96;
    const curve = new THREE.EllipseCurve(0, 0, r, r, Math.PI, 0, true);
    const path = new THREE.CatmullRomCurve3(curve.getPoints(40).map((p) => V(p.x, p.y, 0)));
    const g = new THREE.TubeGeometry(path, 44, w * 0.56, 8, false);
    // uv.x của ống = quãng đường 0..1, giữ lại để mọc dần
    parts.add(g, color, { s: [1, 1, 1.5] });
  });
  const mat = airy(craft({ rough: 0.6, grain: 0.1, bump: 0, rim: 0.3 }), air, {
    extra: {
      key: "bow",
      uniforms: { uGrow: grow },
      vertexHead: "uniform float uGrow; varying float vAlong;",
      vertex: "vAlong = 1. - atan(position.y, position.x) / 3.14159265;",
      head: "uniform float uGrow; varying float vAlong;",
      color: "if (vAlong > uGrow * 1.02 - .01) discard;",
      light: "outgoingLight += diffuseColor.rgb * .22;",
    },
  });
  const mesh = parts.mesh(mat, undefined, false, false);
  // đầu dải đang mọc: bảy hạt tròn che mặt cắt
  const tip = new Parts();
  RAINBOW.forEach((color, i) => tip.add(sph(w * 0.56, 10, 7), color, { p: [R - i * w * 0.96, 0, 0], s: [1, 1, 1.5] }));
  const tipMesh = tip.mesh(airy(craft({ rough: 0.6, grain: 0.1, bump: 0, rim: 0.3 }), air, { extra: { key: "bowtip", light: "outgoingLight += diffuseColor.rgb * .22;" } }), undefined, false, false);
  const group = new THREE.Group();
  group.add(mesh, tipMesh);
  return {
    group,
    set(k: number) {
      grow.value = k;
      group.visible = k > 0.01;
      tipMesh.rotation.z = Math.PI * (1 - k);
    },
  };
}

/**
 * Màn đêm: phủ tối tường và mặt bàn SAU lưng tiểu cảnh, nên Annie và khay vẫn đọc rõ.
 * Hai mặt phẳng nối nhau ở chân tường, độ tối tính theo toạ độ thế giới nên không lộ mép.
 */
export function makeNight(center: THREE.Vector3) {
  const on = { value: 0 };
  const dusk = { value: 0 };
  const wall = new THREE.PlaneGeometry(52, 26).translate(0, 12.9, -8.4);
  const desk = new THREE.PlaneGeometry(52, 44).rotateX(-Math.PI / 2).translate(0, 0.006, 13.6);
  const pos = [...(wall.toNonIndexed().attributes.position!.array as Float32Array), ...(desk.toNonIndexed().attributes.position!.array as Float32Array)];
  wall.dispose();
  desk.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uOn: on, uDusk: dusk, uCenter: { value: center } },
      vertexShader: "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `uniform float uOn, uDusk; uniform vec3 uCenter; varying vec3 vP; void main() {
float d = length((vP - uCenter) * vec3(.075, .085, .13));
float floorPart = step(vP.y, .01) * smoothstep(-8.4, 2., vP.z);
float a = mix(.84, .7, floorPart) * uOn;
vec3 c = mix(vec3(.1, .17, .36), vec3(.03, .05, .13), smoothstep(.05, .75, d));
c = mix(c, mix(vec3(1., .5, .2), vec3(.5, .19, .24), smoothstep(.0, .62, d)), uDusk);
a = mix(a, .7 - .42 * floorPart, uDusk) * mix(1., uOn, uDusk);
gl_FragColor = vec4(c, a + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 160. * uOn); }`,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  m.renderOrder = 0.5;
  m.frustumCulled = false;
  m.userData.ghost = true;
  m.raycast = () => {};
  return {
    mesh: m,
    /** warm: hoàng hôn, cả tường ngả cam tím. */
    set(night: number, warm: number) {
      const k = Math.max(night, warm);
      on.value = clamp(k);
      dusk.value = k > 0.001 ? clamp(warm / k) * (1 - night) : 0;
      m.visible = k > 0.004;
    },
  };
}

/** Luồng nắng từ mặt trời rọi xuống một chỗ: nón sáng mềm mép. */
export function makeBeam(color = 0xffcf7a) {
  const on = { value: 0 };
  const g = new THREE.CylinderGeometry(0.34, 1, 1, 48, 1, true).translate(0, -0.5, 0);
  const m = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      uniforms: { uOn: on, uColor: { value: new THREE.Color(color) } },
      vertexShader: "varying float vD; varying vec3 vN, vV; void main() { vD = -position.y; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }",
      fragmentShader: `uniform float uOn; uniform vec3 uColor; varying float vD; varying vec3 vN, vV; void main() {
float e = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
gl_FragColor = vec4(uColor, e * uOn * smoothstep(0., .1, vD) * smoothstep(.86, .3, vD) * .3); }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  m.renderOrder = 5;
  m.userData.ghost = true;
  m.raycast = () => {};
  const up = V(0, 1, 0);
  return {
    mesh: m,
    set(k: number, from: THREE.Vector3, to: THREE.Vector3, width: number) {
      on.value = k;
      m.visible = k > 0.01;
      const d = from.clone().sub(to);
      m.position.copy(from);
      m.scale.set(width, d.length(), width);
      m.quaternion.setFromUnitVectors(up, d.normalize());
    },
  };
}
