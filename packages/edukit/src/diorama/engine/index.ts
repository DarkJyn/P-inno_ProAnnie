/**
 * Engine 3D của Diorama. Module này kéo theo three.js nên CHỈ được nạp động (`import("./engine")`)
 * từ DioramaCanvas.tsx. Engine không biết gì về React hay OpenUI: nó chỉ vẽ theo SceneState.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createFpsWatch, type QualityTier } from "../quality";
import type { SceneState } from "../state";
import { buildCoast } from "./coast";
import { approach } from "./materials";
import { createMarkers } from "./markers";
import { createStandee } from "./standee";
import { FX_FACTORIES, type FxInstance } from "./weather";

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
const LOOK = new THREE.Vector3(0, 1.85, 0);
const CAM = new THREE.Vector3(0, 6.3, 14.4);

export function createDioramaEngine(canvas: HTMLCanvasElement, o: { onFail(): void }): DioramaEngine {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const maxRatio = small ? 1.5 : 2;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;

  const cam = new THREE.PerspectiveCamera(36, 1.6, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xbfe8a8, 1.0));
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
  const place = buildCoast();
  world.add(place.root);
  const fx = new Map<string, FxInstance>();
  for (const [name, make] of Object.entries(FX_FACTORIES)) {
    const inst = make(place.anchors);
    fx.set(name, inst);
    world.add(inst.object);
  }
  const standee = createStandee(place.anchors);
  world.add(standee.object);
  const markers = createMarkers(place.targets);
  world.add(markers.object);
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  let state: SceneState | null = null;
  let first = true;
  let still = false;
  let running = true;
  let disposed = false;
  let failed = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  let yaw = 0;
  let yawTarget = 0;
  let pullBack = 1;
  let tier: QualityTier = 0;
  const watch = createFpsWatch();
  const look = LOOK.clone();
  const lookTarget = LOOK.clone();

  const fail = () => {
    if (failed || disposed) return;
    failed = true;
    stop();
    o.onFail();
  };

  function applyTier(next: QualityTier) {
    tier = next;
    if (tier >= 1) key.castShadow = false;
    if (tier >= 2) {
      renderer.setPixelRatio(1);
      resize();
    }
    fx.forEach((f) => f.setQuality(tier));
    if (tier >= 3) fail();
  }

  function tick(dt: number, snap: boolean) {
    const t = still ? STILL_T : time;
    const rainLevel = state ? (state.active.includes("rain") ? 1 : state.settled.includes("rain") ? 0.5 : 0) : 0;
    place.update(t, dt, rainLevel);
    fx.forEach((f) => f.update(t, dt));
    standee.update(t, snap ? 10 : dt);
    yaw = snap ? yawTarget : approach(yaw, yawTarget, dt, 9);
    world.rotation.y = yaw;
    standee.object.rotation.y = -yaw;
    if (snap) look.copy(lookTarget);
    else look.lerp(lookTarget, 1 - Math.exp(-2.6 * dt));
    cam.position.set(CAM.x + (look.x - LOOK.x) * 0.6, CAM.y, CAM.z).sub(LOOK).multiplyScalar(pullBack).add(LOOK);
    cam.lookAt(look);
    cam.updateMatrixWorld();
    markers.update(t, dt, cam, snap);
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
  const renderStill = () => {
    if (!disposed && !failed) tick(0, true);
  };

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

  return {
    setState(s) {
      state = s;
      const instant = first || still;
      first = false;
      const sum = new THREE.Vector3();
      let n = 0;
      fx.forEach((f, name) => {
        const level = s.active.includes(name) ? 2 : s.settled.includes(name) ? 1 : 0;
        f.setLevel(level, instant);
        if (level === 2) {
          sum.add(f.focus);
          n += 1;
        }
      });
      standee.show(s.standee);
      if (s.standee) {
        sum.add(place.anchors.center);
        n += 1;
      }
      // camera chỉ lướt nhẹ (12% quãng đường) về phía chỗ đang diễn
      lookTarget.copy(LOOK);
      if (n) {
        sum.multiplyScalar(1 / n);
        // lướt ngang là chính; lướt dọc rất ít để đế sa bàn và bầu trời luôn nằm trọn trong khung
        lookTarget.set(LOOK.x + (sum.x - LOOK.x) * 0.12, LOOK.y + (sum.y - LOOK.y) * 0.04, LOOK.z);
      }
      if (still) {
        canvas.style.transition = "none";
        canvas.style.opacity = "0.35";
        renderStill();
        requestAnimationFrame(() => {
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
        if (state) fx.forEach((f, name) => f.setLevel(state!.active.includes(name) ? 2 : state!.settled.includes(name) ? 1 : 0, true));
        renderStill();
      } else start();
    },
    setRunning(on) {
      running = on;
      if (on) start();
      else stop();
    },
    setQuiz(targets) {
      markers.set(targets);
      if (still || !raf) renderStill();
    },
    feedback(target, ok) {
      markers.feedback(target, ok);
      if (still || !raf) renderStill();
    },
    pick(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1));
      world.updateMatrixWorld();
      raycaster.setFromCamera(ndc, cam);
      return markers.pick(raycaster.ray, world);
    },
    setYaw(rad) {
      yawTarget = Math.max(-0.35, Math.min(0.35, Number.isFinite(rad) ? rad : 0));
      if (still || !raf) renderStill();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      ro?.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
          (mat as THREE.MeshBasicMaterial).map?.dispose();
          mat.dispose();
        }
      });
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
