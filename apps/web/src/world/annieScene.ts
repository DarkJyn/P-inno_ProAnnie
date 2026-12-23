/**
 * Thế giới 3D của Annie (v4 "đất sét mềm"): Annie chibi dựng bằng khối cơ bản + đồi cỏ, cầu vồng, cây, hoa, mây.
 * Module này kéo theo three.js nên CHỈ được nạp động (`import("./annieScene")`) từ AnnieWorld.tsx.
 *
 * Vị trí Annie do CSS quyết định: mỗi khung hình đọc khung "neo" (anchor) trong DOM rồi đặt Annie sao cho
 * chân chạm đáy khung và cao bằng khung → bố cục responsive chỉ cần sửa CSS, không sửa toạ độ 3D.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { AnnieAction } from "@proannie/contracts";
import type { AnnieState } from "@proannie/edukit";
import { ACTION_MS, SLOW, poseFor, type Pose } from "./annieMoves";

export interface AnnieWorldHandle {
  setState(state: AnnieState): void;
  /** Khung DOM mà Annie phải đứng vừa trong đó (null = giữ vị trí cũ). */
  setAnchor(el: HTMLElement | null): void;
  /** prefers-reduced-motion: tắt mọi vòng lặp, chỉ giữ tư thế tĩnh theo trạng thái. */
  setStill(still: boolean): void;
  /** Annie làm mẫu một động tác rồi gọi `onEnd` một lần; động tác mới hoặc `null` thay động tác cũ (không gọi onEnd cũ). */
  play(action: AnnieAction | null, slow: boolean, onEnd: () => void): void;
  dispose(): void;
}

/** Chiều cao Annie (từ đáy bục tới đỉnh búi tóc) và khoảng từ tâm đầu xuống đáy bục, theo đơn vị cảnh. */
/** Phần chân lộ dưới váy: đủ dài để thấy rõ khi Annie nhấc chân, đá bóng. */
const LEG = 0.5;
const ANNIE_H = 4.05 + LEG;
const FEET = 2.62 + LEG;
const GR = 30.4;
const groundLocal = (x: number, z: number) => -GR + Math.sqrt(Math.max(0, GR * GR - x * x - z * z));

type Mat = THREE.Material;

function clay(color: number, o: THREE.MeshPhysicalMaterialParameters = {}): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.6,
    clearcoat: 0.3,
    clearcoatRoughness: 0.55,
    sheen: 0.5,
    sheenRoughness: 0.5,
    sheenColor: 0xffffff,
    ...o,
  });
}

function starGeo(R: number, r: number, depth: number): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r : R;
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i) s.lineTo(x, y);
    else s.moveTo(x, y);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.7,
    bevelSize: R * 0.14,
    bevelSegments: 5,
    curveSegments: 8,
  });
  g.center();
  return g;
}

export function createAnnieWorld(canvas: HTMLCanvasElement, opts: { onLost?: () => void } = {}): AnnieWorldHandle {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.5;

  const CAM_D = 11.8;
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  cam.position.set(0, 0.1, CAM_D);
  cam.lookAt(0, -2.0, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xbfe8a8, 0.95));
  const key = new THREE.DirectionalLight(0xfff1dc, 2.4);
  key.position.set(4, 8, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  key.shadow.radius = 8;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.04;
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 9, bottom: -9, near: 1, far: 40 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9cc0ff, 1.5);
  rim.position.set(-5, 3, -5);
  scene.add(rim);
  const fill = new THREE.PointLight(0xffb3d1, 14, 20);
  fill.position.set(-4, -1, 5);
  scene.add(fill);

  const MAT = {
    skin: clay(0xffd3b4, { roughness: 0.52, sheen: 0.8, sheenColor: 0xff9f8a }),
    blush: new THREE.MeshBasicMaterial({ color: 0xff7fa8, transparent: true, opacity: 0.55 }),
    hair: clay(0x4a2f26, { roughness: 0.42, clearcoat: 0.6, side: THREE.DoubleSide }),
    shirt: clay(0x2f5bea),
    white: clay(0xffffff),
    yellow: clay(0xffc93c, { roughness: 0.35, clearcoat: 0.8 }),
    skirt: clay(0xffc93c),
    eye: new THREE.MeshPhysicalMaterial({ color: 0x1f2a44, roughness: 0.15, clearcoat: 1 }),
    shine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    mouth: clay(0x7a2334),
    tongue: clay(0xff8fb1),
    shoe: clay(0xff5d7a, { roughness: 0.35, clearcoat: 0.7 }),
    stage: clay(0xffe08a),
    cloud: clay(0xffffff, { roughness: 0.85 }),
    grass: clay(0x8fdc7a, { roughness: 0.85, clearcoat: 0 }),
    hill1: clay(0x72cf8c, { roughness: 0.85, clearcoat: 0 }),
    hill2: clay(0x62c4a0, { roughness: 0.85, clearcoat: 0 }),
    trunk: clay(0xb57a4a),
    leaf: clay(0x4fbf6b, { roughness: 0.75 }),
    leaf2: clay(0x7bd66a, { roughness: 0.75 }),
    pink: clay(0xff8fb1),
  };
  const SPH = new THREE.SphereGeometry(1, 48, 36);
  const M = (geo: THREE.BufferGeometry, mat: Mat, parent: THREE.Object3D, shadow = true): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };
  const blob = (mat: Mat, parent: THREE.Object3D, x: number, y: number, z: number, sx: number, sy = sx, sz = sx, shadow = true) => {
    const m = M(SPH, mat, parent, shadow);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  };

  // ------------------------------------------------------------------ Annie
  const rig = new THREE.Group();
  scene.add(rig);
  const annie = new THREE.Group();
  rig.add(annie);
  const head = new THREE.Group();
  annie.add(head);
  const onHead = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, r = 1): T => {
    const v = new THREE.Vector3(x, y, z).normalize();
    head.add(o);
    o.position.copy(v).multiplyScalar(r);
    o.lookAt(v.multiplyScalar(r + 1));
    return o;
  };
  blob(MAT.skin, head, 0, 0, 0, 1, 0.97, 0.98);
  M(new THREE.SphereGeometry(1.12, 64, 48, 0, Math.PI * 2, 0, Math.PI * 0.7), MAT.hair, head).position.set(0, 0.14, -0.2);
  blob(MAT.hair, head, -0.74, 0.98, -0.12, 0.37);
  blob(MAT.hair, head, 0.74, 0.98, -0.12, 0.37);
  blob(MAT.hair, head, -0.3, 0.6, 0.72, 0.56, 0.27, 0.26).rotation.z = 0.38;
  blob(MAT.hair, head, 0.36, 0.6, 0.7, 0.5, 0.26, 0.26).rotation.z = -0.42;
  blob(MAT.hair, head, 0.02, 0.74, 0.7, 0.34, 0.22, 0.24);
  blob(MAT.hair, head, -0.93, -0.3, 0.12, 0.2, 0.36, 0.34);
  blob(MAT.hair, head, 0.93, -0.3, 0.12, 0.2, 0.36, 0.34);
  onHead(new THREE.Mesh(starGeo(0.2, 0.09, 0.05), MAT.yellow), 0.66, 0.62, 0.62, 1.2).castShadow = true;

  const eyes = [-1, 1].map((s) => {
    const g = onHead(new THREE.Group(), s * 0.39, -0.07, 1, 0.975);
    const open = blob(MAT.eye, g, 0, 0, 0, 0.15, 0.2, 0.06, false);
    const hi = M(SPH, MAT.shine, open, false);
    hi.scale.set(0.3, 0.22, 0.3);
    hi.position.set(0.3, 0.38, 0.8);
    const hi2 = M(SPH, MAT.shine, open, false);
    hi2.scale.set(0.14, 0.1, 0.2);
    hi2.position.set(-0.3, -0.35, 0.85);
    const arc = M(new THREE.TorusGeometry(0.12, 0.032, 12, 24, Math.PI), MAT.eye, g, false);
    arc.visible = false;
    return { g, open, arc, base: g.position.clone() };
  });
  onHead(new THREE.Mesh(SPH, MAT.blush), -0.6, -0.36, 0.8, 0.975).scale.set(0.2, 0.13, 0.02);
  onHead(new THREE.Mesh(SPH, MAT.blush), 0.6, -0.36, 0.8, 0.975).scale.set(0.2, 0.13, 0.02);
  const mouth = onHead(new THREE.Group(), 0, -0.4, 1, 0.975);
  const smile = M(new THREE.TorusGeometry(0.17, 0.034, 12, 28, Math.PI), MAT.eye, mouth, false);
  smile.rotation.z = Math.PI;
  smile.position.y = 0.07;
  const mouthOpen = new THREE.Group();
  mouth.add(mouthOpen);
  blob(MAT.mouth, mouthOpen, 0, 0, 0, 0.15, 0.13, 0.045, false);
  blob(MAT.tongue, mouthOpen, 0, -0.055, 0.02, 0.09, 0.05, 0.04, false);

  const body = new THREE.Group();
  body.position.y = -1.52;
  annie.add(body);
  M(new THREE.CapsuleGeometry(0.52, 0.3, 12, 32), MAT.shirt, body).scale.set(1.18, 1, 0.98);
  const collar = M(new THREE.TorusGeometry(0.33, 0.085, 14, 36), MAT.white, body);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.6;
  M(starGeo(0.15, 0.068, 0.03), MAT.yellow, body).position.set(0, 0.04, 0.53);
  M(new THREE.CylinderGeometry(0.54, 0.84, 0.36, 48), MAT.skirt, body).position.y = -0.4;
  const hem = M(new THREE.TorusGeometry(0.84, 0.05, 10, 48), MAT.skirt, body);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = -0.58;
  const arms = [-1, 1].map((s) => {
    const p = new THREE.Group();
    p.position.set(s * 0.6, 0.36, 0);
    body.add(p);
    M(new THREE.CapsuleGeometry(0.15, 0.36, 8, 16), MAT.shirt, p).position.y = -0.3;
    blob(MAT.skin, p, 0, -0.66, 0, 0.18);
    return p;
  });
  // Chân: hông → gối → giày. Đế giày luôn chạm mặt bục khi đứng (FEET).
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.28, -1.86, 0);
    annie.add(hip);
    const half = (0.22 + LEG) / 2;
    M(new THREE.CapsuleGeometry(0.135, half, 8, 16), MAT.skin, hip).position.y = -half / 2;
    const knee = new THREE.Group();
    knee.position.y = -half;
    hip.add(knee);
    M(new THREE.CapsuleGeometry(0.13, half, 8, 16), MAT.skin, knee).position.y = -half / 2;
    blob(MAT.white, knee, 0, -half - 0.08, 0, 0.17, 0.12, 0.17); // cổ tất
    blob(MAT.shoe, knee, 0, -half - 0.25, 0.14, 0.25, 0.16, 0.36);
    return { hip, knee, s };
  });
  // Đồ dùng khi làm mẫu: bóng mềm, mũ bảo hiểm.
  const BALL_R = 0.34;
  const ball = new THREE.Group();
  ball.visible = false;
  rig.add(ball);
  blob(MAT.white, ball, 0, 0, 0, BALL_R);
  for (const [x, y, z] of [[0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0]] as const) {
    const dot = M(new THREE.SphereGeometry(BALL_R * 1.02, 20, 12, 0, Math.PI * 2, 0, 0.42), MAT.shirt, ball, false);
    dot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z));
  }
  const helmet = new THREE.Group();
  helmet.visible = false;
  head.add(helmet);
  M(new THREE.SphereGeometry(1.24, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.42), MAT.shoe, helmet).position.y = 0.12;
  const brim = M(new THREE.TorusGeometry(1.2, 0.07, 12, 48), MAT.white, helmet);
  brim.rotation.x = Math.PI / 2;
  brim.position.y = 0.42;
  M(new THREE.CylinderGeometry(1.55, 1.65, 0.12, 64), MAT.stage, rig).position.y = -2.54 - LEG;

  // ------------------------------------------------------------------ thế giới (y = 0 là mặt cỏ dưới chân Annie)
  const world = new THREE.Group();
  scene.add(world);
  const ground = M(new THREE.SphereGeometry(GR, 96, 64), MAT.grass, world);
  ground.position.y = -GR;
  ground.castShadow = false;
  const h1 = M(SPH, MAT.hill1, world, false);
  h1.position.set(-9, -4.6, -7);
  h1.scale.setScalar(6);
  h1.receiveShadow = true;
  const h2 = M(SPH, MAT.hill2, world, false);
  h2.position.set(9.5, -5.8, -9);
  h2.scale.setScalar(7.4);
  h2.receiveShadow = true;
  [0xff8a8a, 0xffc078, 0xffe57a, 0x9be3a0, 0x8ec9ff].forEach((c, i) => {
    const r = M(new THREE.TorusGeometry(7.6 - i * 0.42, 0.21, 10, 80, Math.PI), clay(c, { roughness: 0.9, clearcoat: 0 }), world, false);
    r.position.set(0.5, -1.0, -10);
  });
  const tree = (x: number, z: number, s: number) => {
    const g = new THREE.Group();
    M(new THREE.CylinderGeometry(0.16, 0.22, 1.3, 16), MAT.trunk, g).position.y = 0.6;
    blob(MAT.leaf, g, 0, 1.75, 0, 0.95, 0.9, 0.95);
    blob(MAT.leaf2, g, -0.5, 1.4, 0.3, 0.6);
    blob(MAT.leaf2, g, 0.55, 1.5, 0.2, 0.55);
    g.position.set(x, groundLocal(x, z) - 0.05, z);
    g.scale.setScalar(s);
    world.add(g);
    return g;
  };
  const trees = [tree(-6.4, -3.2, 1.25), tree(6.8, -4, 1.4), tree(-8.6, -5.5, 1.0)];
  const PET = [0xff8fb1, 0xffffff, 0xffc93c, 0xb69cff, 0xff8a65].map((c) => clay(c));
  const FLOWERS: [number, number][] = [
    [-5.2, 1.6], [-3.6, 2.6], [-2.1, 1.2], [2.4, 1.5], [3.9, 2.5], [5.4, 1.2],
    [-4.4, -0.6], [4.6, -0.8], [1.2, 2.9], [-0.9, 3.1], [6.3, 2.9], [-6.4, 2.8],
  ];
  FLOWERS.forEach(([x, z], i) => {
    const g = new THREE.Group();
    M(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6), MAT.leaf, g, false).position.y = 0.12;
    for (let k = 0; k < 5; k++) {
      const a = (k * Math.PI * 2) / 5;
      blob(PET[i % PET.length]!, g, Math.cos(a) * 0.085, 0.27, Math.sin(a) * 0.085, 0.07, 0.04, 0.07, false);
    }
    blob(MAT.yellow, g, 0, 0.29, 0, 0.055, 0.045, 0.055, false);
    g.position.set(x, groundLocal(x, z) - 0.02, z);
    world.add(g);
  });

  // bầu trời (đi theo `world`): mây trôi, sao xoay
  const sky = new THREE.Group();
  world.add(sky);
  sky.position.y = 2.6;
  const floaters: { o: THREE.Object3D; y: number; sp: number; ph: number; spin: number; drift: number }[] = [];
  const cloud = (x: number, y: number, z: number, s: number) => {
    const g = new THREE.Group();
    const parts: [number, number, number, number][] = [[0, 0, 0, 0.6], [0.55, -0.08, 0, 0.45], [-0.55, -0.1, 0, 0.42], [0.15, 0.25, -0.1, 0.42]];
    parts.forEach(([a, b, c, r]) => blob(MAT.cloud, g, a, b, c, r, r * 0.9, r * 0.9, false));
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    sky.add(g);
    floaters.push({ o: g, y, sp: 0.5 + Math.random() * 0.4, ph: Math.random() * 6, spin: 0, drift: 0.12 + Math.random() * 0.1 });
  };
  cloud(-5.2, 1.0, -2, 1.05);
  cloud(-2.6, 2.1, -6, 0.9);
  cloud(5.6, 0.2, -3, 0.9);
  cloud(2.6, 2.4, -7, 0.75);
  const fStar = (x: number, y: number, z: number, s: number, mat: Mat) => {
    const m = M(starGeo(0.3, 0.135, 0.08), mat, sky, false);
    m.position.set(x, y, z);
    m.scale.setScalar(s);
    floaters.push({ o: m, y, sp: 0.8 + Math.random() * 0.5, ph: Math.random() * 6, spin: 0.6, drift: 0 });
  };
  fStar(-3.3, 1.3, 0, 0.8, MAT.yellow);
  fStar(-5.9, -0.6, -0.5, 0.55, MAT.pink);
  fStar(3.2, 1.6, -1, 0.6, MAT.yellow);

  // ------------------------------------------------------------------ trạng thái
  let state: AnnieState = "idle";
  let act: { action: AnnieAction; ms: number; at: number; onEnd: (() => void) | null } | null = null;
  let helmetOn = false;
  let still = false;
  let anchor: HTMLElement | null = null;
  let clock = 0;
  let last = performance.now();
  let greetUntil = 3.2;
  let placed = false;
  let raf = 0;
  let disposed = false;
  const ptr = { x: 0, y: 0, live: false };
  const cur = { hx: 0, hy: 0, hz: 0, y: 0, mouth: 0, eye: 1, aL: -0.3, aR: 0.3, lean: 0, ex: 0, ey: 0 };
  const target = { x: 0, y: 0, s: 1, side: 0 };
  const damp = (a: number, b: number, k: number) => a + (b - a) * k;

  const onPtr = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
    ptr.y = (e.clientY / window.innerHeight) * 2 - 1;
    ptr.live = true;
  };
  window.addEventListener("pointermove", onPtr, { passive: true });
  const onLost = (e: Event) => {
    e.preventDefault();
    opts.onLost?.();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const toWorld = (px: number, py: number, cr: DOMRect, out: THREE.Vector3): boolean => {
    ndc.set(((px - cr.left) / cr.width) * 2 - 1, -(((py - cr.top) / cr.height) * 2 - 1));
    cam.updateMatrixWorld();
    ray.setFromCamera(ndc, cam);
    return ray.ray.intersectPlane(plane, out) !== null;
  };

  let frameNo = 0;
  function measure() {
    const cr = canvas.getBoundingClientRect();
    if (!anchor || cr.width < 2 || cr.height < 2) return;
    const r = anchor.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    const cx = r.left + r.width / 2;
    if (!toWorld(cx, r.bottom, cr, pA) || !toWorld(cx, r.top, cr, pB)) return;
    target.s = Math.max(0.12, (pB.y - pA.y) / ANNIE_H);
    target.x = pA.x;
    target.y = pA.y + FEET * target.s;
    // Annie đứng lệch trái màn hình → quay sang phải nhìn bảng.
    const rel = (cx - cr.left) / cr.width;
    target.side = rel < 0.36 ? 1 : rel > 0.64 ? -1 : 0;
    if (!placed) {
      placed = true;
      rig.position.set(target.x, target.y, 0);
      rig.scale.setScalar(target.s);
      world.position.y = worldY();
    }
  }
  /** Mặt cỏ đi theo chân Annie; Annie quá nhỏ (đầu trang điện thoại) → cỏ nằm ở 72% chiều cao màn hình. */
  function worldY(): number {
    if (target.s < 0.45) {
      const cr = canvas.getBoundingClientRect();
      if (toWorld(cr.left + cr.width / 2, cr.top + cr.height * 0.72, cr, pB)) return pB.y;
    }
    return rig.position.y - FEET * rig.scale.x - groundLocal(rig.position.x, 0);
  }

  function frame(now: number) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden) {
      last = now;
      return;
    }
    const elapsed = Math.max(0, (now - last) / 1000);
    const dt = Math.min(0.05, elapsed);
    last = now;
    clock += dt;
    const t = still ? 0 : clock;

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w < 2 || h < 2) return;
    const pr = renderer.getPixelRatio();
    if (canvas.width !== Math.floor(w * pr) || canvas.height !== Math.floor(h * pr)) {
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
      frameNo = 0;
    }
    if (frameNo++ % 4 === 0) measure();

    const px = ptr.live ? ptr.x : Math.sin(t * 0.5) * 0.25;
    const py = ptr.live ? ptr.y : -0.35;
    const g = {
      hx: (py + 0.45) * 0.14,
      hy: px * 0.38,
      hz: Math.sin(t * 0.9) * 0.03,
      y: 0,
      mouth: 0,
      eye: 1,
      aL: -0.3,
      aR: 0.3,
      lean: 0,
      ex: px * 0.035,
      ey: -(py + 0.45) * 0.025,
    };
    let happy = false;
    if (state === "idle" && !still && clock < greetUntil) {
      g.aR = 2.55 + Math.sin(t * 10) * 0.32;
      g.hz = 0.1;
    }
    if (state === "listening") {
      g.hz = 0.17;
      g.eye = 1.14;
      g.lean = 0.07;
      g.hx += 0.04;
    }
    if (state === "thinking") {
      g.hy = 0.28 + Math.sin(t * 0.9) * 0.07;
      g.hx = -0.2;
      g.hz = -0.08;
      g.ex = 0.04;
      g.ey = 0.05;
      g.aR = 2.2;
    }
    if (state === "speaking") {
      g.mouth = still ? 0.7 : 0.3 + 0.7 * Math.abs(Math.sin(t * 11)) * (0.6 + 0.4 * Math.sin(t * 3.7));
      g.hx += Math.sin(t * 2.4) * 0.05;
      g.aR = 0.9 + Math.sin(t * 2.2) * 0.3;
      g.aL = -0.5 - Math.sin(t * 1.7 + 1) * 0.15;
    }
    if (state === "happy") {
      happy = true;
      g.y = still ? 0 : Math.abs(Math.sin(t * 6.5)) * 0.38;
      g.aL = -2.6 - Math.sin(t * 13) * 0.15;
      g.aR = 2.6 + Math.sin(t * 13) * 0.15;
      g.mouth = 1;
      g.hz = Math.sin(t * 6.5) * 0.08;
    }
    if (target.side !== 0 && !happy) {
      g.hy = target.side * 0.42 + px * 0.12;
      if (state === "speaking") {
        if (target.side > 0) g.aR = 1.75 + Math.sin(t * 3) * 0.12;
        else g.aL = -1.75 - Math.sin(t * 3) * 0.12;
      }
    }
    // Đang làm mẫu: tay chân theo động tác; xong thì về tư thế thường (riêng ngủ thì giữ).
    let pose: Pose | null = null;
    if (act) {
      act.at = Math.min(act.ms, act.at + dt * 1000);
      const done = act.at >= act.ms;
      // reduced-motion: một tư thế tĩnh tiêu biểu thay cho chuyển động
      pose = poseFor(act.action, still && !done ? 0.62 : act.at / act.ms);
      if (act.action === "helmet") helmetOn = true;
      if (!done || act.action === "sleep") {
        happy = false;
        Object.assign(g, { aL: pose.armL, aR: pose.armR, hy: g.hy * 0.4, hz: pose.tilt, lean: pose.lean, y: pose.hop });
      }
      if (done && act.onEnd) {
        const end = act.onEnd;
        act.onEnd = null;
        end();
      }
    }
    const k = still ? 1 : 1 - Math.exp(-dt * (act ? 16 : 9));
    (Object.keys(g) as (keyof typeof g)[]).forEach((n) => {
      cur[n] = damp(cur[n], g[n], k);
    });

    // Vị trí bám theo thời gian thật (tab vừa quay lại / máy giật khung → tới nơi luôn, không lết chậm).
    const k2 = still ? 1 : 1 - Math.exp(-Math.min(1.5, elapsed) * 4.5);
    rig.position.x = damp(rig.position.x, target.x, k2);
    rig.position.y = damp(rig.position.y, target.y, k2);
    rig.scale.setScalar(damp(rig.scale.x, target.s, k2));
    world.position.y = damp(world.position.y, worldY(), k2);
    const moving = !still && Math.abs(rig.position.x - target.x) > 0.15;

    head.rotation.set(cur.hx, cur.hy, cur.hz);
    head.position.y = Math.sin(t * 2) * 0.02;
    annie.position.y = cur.y + (moving ? Math.abs(Math.sin(t * 9)) * 0.22 : 0);
    annie.rotation.x = cur.lean;
    annie.rotation.y = cur.hy * 0.3 + (pose?.turn ?? 0);
    legs.forEach((l, i) => {
      l.hip.rotation.x = -(pose ? (i ? pose.hipR : pose.hipL) : 0);
      l.hip.rotation.z = l.s * (pose ? (i ? pose.splayR : pose.splayL) : 0);
      l.knee.rotation.x = pose ? (i ? pose.kneeR : pose.kneeL) : 0;
    });
    ball.visible = !!pose?.ball;
    if (pose?.ball) {
      ball.position.set(pose.ball.x, -2.48 - LEG + BALL_R + pose.ball.y, pose.ball.z);
      ball.rotation.z = -pose.ball.x / BALL_R;
    }
    helmet.visible = helmetOn;
    helmet.position.y = pose?.helmet ?? 0;
    body.scale.y = 1 + Math.sin(t * 2) * 0.015;
    arms[0]!.rotation.z = cur.aL;
    arms[1]!.rotation.z = cur.aR;
    arms[0]!.rotation.x = arms[1]!.rotation.x = -(pose?.armFwd ?? 0);
    const blink = !still && !happy && t % 3.4 < 0.13 ? 0.08 : pose?.eyesShut ? 0.08 : 1;
    for (const e of eyes) {
      e.open.visible = !happy;
      e.arc.visible = happy;
      e.open.scale.set(0.15 * cur.eye, 0.2 * cur.eye * blink, 0.06);
      e.g.position.set(e.base.x + cur.ex, e.base.y + cur.ey, e.base.z);
    }
    smile.visible = cur.mouth < 0.08;
    mouthOpen.visible = !smile.visible;
    mouthOpen.scale.set(1 + (happy ? 0.25 : 0), Math.max(0.12, cur.mouth), 1);
    if (!still) {
      for (const f of floaters) {
        f.o.position.y = f.y + Math.sin(t * f.sp + f.ph) * 0.14;
        f.o.position.x += f.drift * dt;
        if (f.o.position.x > 12) f.o.position.x = -12;
        f.o.rotation.z = Math.sin(t * f.sp * 0.6 + f.ph) * 0.1;
        f.o.rotation.y += f.spin * dt;
      }
      trees.forEach((tr, i) => {
        tr.rotation.z = Math.sin(t * 1.1 + i) * 0.025;
      });
    }
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(frame);

  return {
    setState(s) {
      state = s;
    },
    setAnchor(el) {
      anchor = el;
      frameNo = 0;
    },
    setStill(b) {
      still = b;
    },
    play(action, slow, onEnd) {
      if (!action) helmetOn = false;
      act = action ? { action, ms: ACTION_MS[action] * (slow ? SLOW : 1), at: 0, onEnd } : null;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPtr);
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.geometry.dispose();
      });
      Object.values(MAT).forEach((m) => m.dispose());
      PET.forEach((m) => m.dispose());
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
    },
  };
}
