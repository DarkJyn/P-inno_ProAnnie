/**
 * Engine 3D của Diorama. Module này kéo theo three.js nên CHỈ được nạp động (`import("./engine")`)
 * từ DioramaCanvas.tsx. Engine không biết gì về React hay OpenUI: nó chỉ vẽ theo SceneState.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createFpsWatch, type QualityTier } from "../quality";
import type { SceneState } from "../state";
import { DIORAMA_FX, type DioramaPlace } from "../vocab";
import { FX_FACTORIES, makeFxContext } from "./fx";
import { approach } from "./materials";
import { createMarkers } from "./markers";
import type { FxCtx, FxInstance, Levels, Place } from "./place";
import { PLACE_BUILDERS } from "./places";
import { createStandee, type Standee } from "./standee";

export interface DioramaEngine {
  setState(s: SceneState): void;
  /** prefers-reduced-motion: không vòng lặp; mỗi bước là một tư thế tĩnh, đổi bước bằng mờ chuyển. */
  setStill(still: boolean): void;
  /** Dừng / chạy vòng vẽ (tab ẩn, sa bàn ra khỏi màn hình). */
  setRunning(on: boolean): void;
  /** Xoay sa bàn quanh trục đứng (bé kéo ngón tay). */
  setYaw(rad: number): void;
  /** Câu đố "chạm vào vật": vẽ vòng sáng lên các vật chạm được; null = tắt. */
  setQuiz(targets: readonly string[] | null): void;
  /** Phản hồi cho một lần chạm: đúng (vòng xanh bung ra) / sai (vòng đỏ lắc rồi tắt). */
  feedback(target: string, ok: boolean): void;
  /** Vật chạm được nằm dưới điểm (clientX, clientY) của màn hình, hoặc null. */
  pick(clientX: number, clientY: number): string | null;
  dispose(): void;
}

/** Thời điểm "đóng băng" cho tư thế tĩnh: hạt mưa / hơi nước rải đều, không dồn một chỗ. */
const STILL_T = 2.4;
const DEFAULT_LOOK = new THREE.Vector3(0, 1.85, 0);
/** Camera đứng chếch phía trước, trên cao so với điểm nhìn. */
const CAM_OFFSET = new THREE.Vector3(0, 4.45, 14.4);
/** Chỗ đứng của các vật phụ (`things`) so với `anchors.center`. */
const THING_OFFSETS: [number, number][] = [
  [1.5, -0.5],
  [-1.5, -0.4],
  [2.7, 0.2],
  [-2.6, 0.3],
];
const NOON = new THREE.Color(0xfff1dc);
const DUSK = new THREE.Color(0xff9a52);

interface Mounted {
  name: DioramaPlace;
  place: Place;
  ctx: FxCtx;
  group: THREE.Group;
  fx: Map<string, FxInstance>;
  standee: Standee;
  things: Standee[];
  markers: ReturnType<typeof createMarkers>;
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      (mat as THREE.MeshBasicMaterial).map?.dispose();
      mat.dispose();
    }
    const inst = obj as THREE.InstancedMesh;
    if (inst.isInstancedMesh) inst.dispose();
  });
}

export function createDioramaEngine(canvas: HTMLCanvasElement, o: { onFail(): void }): DioramaEngine {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const maxRatio = small ? 1.5 : 2;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTex = pmrem.fromScene(room, 0.04).texture;
  scene.environment = envTex;

  const cam = new THREE.PerspectiveCamera(36, 1.6, 0.1, 100);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xbfe8a8, 1.0);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff1dc, 2.3);
  key.position.set(-4, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.04;
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -5, near: 1, far: 30 });
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x9cc0ff, 1.1);
  rim.position.set(5, 4, -6);
  scene.add(rim);

  // Mọi thứ của sa bàn nằm trong `world` để xoay cả khối khi bé kéo.
  const world = new THREE.Group();
  scene.add(world);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  let cur: Mounted | null = null;
  let state: SceneState | null = null;
  let quiz: readonly string[] | null = null;
  let first = true;
  let still = false;
  let running = true;
  let disposed = false;
  let failed = false;
  let raf = 0;
  let fadeRaf = 0;
  let last = 0;
  let time = 0;
  let yaw = 0;
  let yawTarget = 0;
  let pullBack = 1;
  let tier: QualityTier = 0;
  let skyShown = "";
  const watch = createFpsWatch();
  const base = DEFAULT_LOOK.clone();
  const look = DEFAULT_LOOK.clone();
  const lookTarget = DEFAULT_LOOK.clone();

  const fail = () => {
    if (failed || disposed) return;
    failed = true;
    stop();
    o.onFail();
  };

  const levelOf = (s: SceneState, name: string): 0 | 1 | 2 => (s.active.includes(name) ? 2 : s.settled.includes(name) ? 1 : 0);

  /** Dựng địa hình + hiệu ứng của nó (gỡ địa hình cũ nếu có). */
  function mount(name: DioramaPlace) {
    if (cur) {
      world.remove(cur.group);
      disposeTree(cur.group);
    }
    const place = PLACE_BUILDERS[name]();
    const ctx = makeFxContext(place);
    const group = new THREE.Group();
    group.add(place.root);
    const fx = new Map<string, FxInstance>();
    for (const [fxName, make] of Object.entries(FX_FACTORIES)) {
      if (!DIORAMA_FX[fxName]?.places.includes(name)) continue;
      const inst = make(ctx);
      inst.setQuality(tier);
      fx.set(fxName, inst);
      group.add(inst.object);
    }
    const again = () => {
      if (still || !raf) renderStill();
    };
    const c = place.anchors.center;
    const standee = createStandee(place.anchors, c, 1, again);
    const things = THING_OFFSETS.map(([dx, dz]) => createStandee(place.anchors, new THREE.Vector3(c.x + dx, c.y, c.z + dz), 0.62, again));
    for (const s of [standee, ...things]) group.add(s.object);
    const markers = createMarkers(place.targets);
    group.add(markers.object);
    markers.set(quiz);
    world.add(group);
    cur = { name, place, ctx, group, fx, standee, things, markers };
    base.copy(place.look ?? DEFAULT_LOOK);
    lookTarget.copy(base);
    look.copy(base);
    first = true;
  }

  /** Ánh sáng chung theo nhóm hiệu ứng "trời" (hoặc ánh sáng không gian). */
  function light(m: Mounted) {
    const space = !!m.place.space;
    const d = space ? 0 : m.ctx.env.daylight;
    const w = space ? 0 : m.ctx.env.warmth;
    hemi.intensity = space ? 0.3 : 0.3 + 0.7 * d;
    key.intensity = space ? 0 : 2.3 * (0.12 + 0.88 * d);
    key.color.copy(NOON).lerp(DUSK, w);
    rim.intensity = space ? 0.25 : 1.1 * d;
    scene.environmentIntensity = space ? 0.12 : 0.1 + 0.35 * d;
    renderer.toneMappingExposure = space ? 1.05 : 0.8 + 0.25 * d;
    const sky = space ? "night" : m.ctx.env.sky;
    if (sky !== skyShown) {
      skyShown = sky;
      // nền trời là CSS của khung chứa (canvas trong suốt): CSS tự chuyển mượt giữa ngày / hoàng hôn / đêm
      canvas.parentElement?.setAttribute("data-sky", sky);
    }
  }

  function tick(dt: number, snap: boolean) {
    const m = cur;
    if (!m) return;
    const t = still ? STILL_T : time;
    const levels: Levels = {};
    const s = state;
    if (s) m.fx.forEach((_f, name) => (levels[name] = levelOf(s, name) / 2));
    m.place.update(t, dt, levels);
    m.fx.forEach((f) => f.update(t, dt));
    const sdt = snap ? 10 : dt;
    m.standee.update(t, sdt);
    m.things.forEach((x) => x.update(t, sdt));
    light(m);
    yaw = snap ? yawTarget : approach(yaw, yawTarget, dt, 9);
    world.rotation.y = yaw;
    for (const x of [m.standee, ...m.things]) x.object.rotation.y = -yaw;
    if (snap) look.copy(lookTarget);
    else look.lerp(lookTarget, 1 - Math.exp(-2.6 * dt));
    cam.position.copy(CAM_OFFSET).multiplyScalar(pullBack * (m.place.zoom ?? 1)).add(base);
    cam.position.x = base.x + (look.x - base.x) * 0.6;
    cam.lookAt(look);
    cam.updateMatrixWorld();
    m.markers.update(t, dt, cam, snap);
    renderer.render(scene, cam);
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dtMs = last ? now - last : 16.7;
    last = now;
    const dt = Math.min(dtMs, 100) / 1000;
    time += dt;
    tick(dt, false);
    const next = watch.sample(dtMs);
    if (next !== tier) applyTier(next);
  }
  function start() {
    if (raf || !running || still || disposed || failed) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  function renderStill() {
    if (!disposed && !failed) tick(0, true);
  }

  function applyTier(next: QualityTier) {
    tier = next;
    if (tier >= 1) key.castShadow = false;
    if (tier >= 2) {
      renderer.setPixelRatio(1);
      resize();
    }
    cur?.fx.forEach((f) => f.setQuality(tier));
    if (tier >= 3) fail();
  }

  function resize() {
    const box = canvas.parentElement ?? canvas;
    const w = Math.max(1, box.clientWidth);
    const h = Math.max(1, box.clientHeight);
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    // khung hẹp (điện thoại dọc): lùi camera để vẫn thấy trọn bề ngang sa bàn
    pullBack = Math.max(1, 1.55 / cam.aspect);
    cam.updateProjectionMatrix();
    if (still || !raf) renderStill();
  }
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
  ro?.observe(canvas.parentElement ?? canvas);
  resize();

  const onLost = (e: Event) => {
    e.preventDefault();
    fail();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  start();

  function applyLevels(m: Mounted, s: SceneState, instant: boolean) {
    const sum = new THREE.Vector3();
    let n = 0;
    m.fx.forEach((f, name) => {
      const level = levelOf(s, name);
      f.setLevel(level, instant);
      if (level === 2) {
        sum.add(f.focus);
        n += 1;
      }
    });
    m.standee.show(s.standee, s.standeeMode);
    m.things.forEach((x, i) => x.show(s.things[i] ?? null));
    if (s.standee && s.standeeMode === "stand") {
      sum.add(m.place.anchors.center);
      n += 1;
    }
    // camera chỉ lướt nhẹ về phía chỗ đang diễn; lướt dọc rất ít để sa bàn và bầu trời luôn nằm trọn trong khung
    lookTarget.copy(base);
    if (n) {
      sum.multiplyScalar(1 / n);
      lookTarget.set(base.x + (sum.x - base.x) * 0.12, base.y + (sum.y - base.y) * 0.04, base.z);
    }
  }

  return {
    setState(s) {
      state = s;
      if (!cur || cur.name !== s.place) mount(s.place);
      const instant = first || still;
      first = false;
      if (cur) applyLevels(cur, s, instant);
      if (still) {
        canvas.style.transition = "none";
        canvas.style.opacity = "0.35";
        renderStill();
        cancelAnimationFrame(fadeRaf);
        fadeRaf = requestAnimationFrame(() => {
          canvas.style.transition = "opacity 320ms ease-out";
          canvas.style.opacity = "1";
        });
      }
    },
    setStill(on) {
      if (still === on) return;
      still = on;
      if (on) {
        stop();
        if (state && cur) applyLevels(cur, state, true);
        renderStill();
      } else start();
    },
    setRunning(on) {
      running = on;
      if (on) start();
      else stop();
    },
    setQuiz(targets) {
      quiz = targets;
      cur?.markers.set(targets);
      if (still || !raf) renderStill();
    },
    feedback(target, ok) {
      cur?.markers.feedback(target, ok);
      if (still || !raf) renderStill();
    },
    pick(clientX, clientY) {
      if (!cur) return null;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1));
      world.updateMatrixWorld();
      raycaster.setFromCamera(ndc, cam);
      return cur.markers.pick(raycaster.ray, world);
    },
    setYaw(rad) {
      yawTarget = Math.max(-0.35, Math.min(0.35, Number.isFinite(rad) ? rad : 0));
      if (still || !raf) renderStill();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      cancelAnimationFrame(fadeRaf);
      ro?.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      disposeTree(scene);
      disposeTree(room);
      key.shadow.map?.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
