/**
 * Câu đố "chạm vào vật": vòng sáng nhấp nháy trên các vật chạm được (thay cho chữ "chạm vào đây"),
 * dò vật theo tia từ điểm chạm, và phản hồi đúng (vòng xanh bung ra) / sai (vòng đỏ lắc rồi tắt).
 */
import * as THREE from "three";
import { approach } from "./materials";

export interface TargetSpot {
  /** Tâm vùng chạm, theo toạ độ của sa bàn. */
  pos: THREE.Vector3;
  /** Bán kính vùng chạm (rộng rãi cho ngón tay bé). */
  r: number;
}

const IDLE = new THREE.Color(0xffffff);
const OK = new THREE.Color(0x2fc46a);
const BAD = new THREE.Color(0xff5d5d);
const FEEDBACK_S = 0.7;

interface Marker {
  group: THREE.Group;
  mat: THREE.MeshBasicMaterial;
  rimMat: THREE.MeshBasicMaterial;
  wanted: boolean;
  k: number;
  mode: "idle" | "ok" | "bad";
  t: number;
  phase: number;
  /** Vị trí x gốc (phản hồi "sai" lắc quanh đây). */
  home: number;
}

export function createMarkers(spots: Record<string, TargetSpot>): {
  object: THREE.Group;
  /** Các vật đang chạm được (null = không có câu đố). */
  set(targets: readonly string[] | null): void;
  feedback(target: string, ok: boolean): void;
  /** Vật trúng tia (trong số đang chạm được), gần camera nhất; null nếu trượt. */
  pick(ray: THREE.Ray, world: THREE.Object3D): string | null;
  update(t: number, dt: number, camera: THREE.Camera, snap: boolean): void;
} {
  const object = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(0.34, 0.045, 10, 36);
  const dotGeo = new THREE.SphereGeometry(0.07, 12, 10);
  // viền mực mờ phía sau để vòng trắng vẫn rõ trên nền sáng (mây trắng, bầu trời)
  const rimGeo = new THREE.TorusGeometry(0.34, 0.085, 10, 36);
  const markers = new Map<string, Marker>();
  let i = 0;
  for (const [name, spot] of Object.entries(spots)) {
    // luôn vẽ đè lên cảnh để bé thấy được cả vòng nằm sau đám mây / ngọn núi
    const mat = new THREE.MeshBasicMaterial({ color: IDLE, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false });
    const group = new THREE.Group();
    group.position.copy(spot.pos);
    group.visible = false;
    group.renderOrder = 10;
    const rimMat = new THREE.MeshBasicMaterial({ color: 0x1f2a44, transparent: true, opacity: 0.3, depthTest: false, depthWrite: false });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.renderOrder = 9;
    group.add(rim);
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.renderOrder = 10;
    const dot = new THREE.Mesh(dotGeo, mat);
    dot.renderOrder = 10;
    group.add(ring, dot);
    object.add(group);
    markers.set(name, { group, mat, rimMat, wanted: false, k: 0, mode: "idle", t: 0, phase: i++ * 0.9, home: spot.pos.x });
  }
  const sphere = new THREE.Sphere();
  const hit = new THREE.Vector3();

  return {
    object,
    set(targets) {
      markers.forEach((m, name) => (m.wanted = !!targets?.includes(name)));
    },
    feedback(target, ok) {
      const m = markers.get(target);
      if (!m) return;
      m.mode = ok ? "ok" : "bad";
      m.t = 0;
      m.k = 1;
    },
    pick(ray, world) {
      let best: string | null = null;
      let bestD = Infinity;
      markers.forEach((m, name) => {
        if (!m.wanted || m.mode !== "idle") return;
        const spot = spots[name]!;
        sphere.center.copy(spot.pos).applyMatrix4(world.matrixWorld);
        sphere.radius = spot.r;
        if (!ray.intersectSphere(sphere, hit)) return;
        const d = hit.distanceToSquared(ray.origin);
        if (d < bestD) {
          bestD = d;
          best = name;
        }
      });
      return best;
    },
    update(t, dt, camera, snap) {
      markers.forEach((m) => {
        if (m.mode === "idle") {
          m.k = snap ? (m.wanted ? 1 : 0) : approach(m.k, m.wanted ? 1 : 0, dt, 6);
          m.mat.color.copy(IDLE);
          m.mat.opacity = 0.95 * m.k;
          m.group.scale.setScalar(m.k * (1 + 0.14 * Math.sin(t * 4 + m.phase)));
          m.group.position.x = m.home;
        } else {
          m.t += snap ? FEEDBACK_S : dt;
          const u = Math.min(1, m.t / FEEDBACK_S);
          if (m.mode === "ok") {
            m.mat.color.copy(OK);
            m.mat.opacity = 0.95 * (1 - u);
            m.group.scale.setScalar(1 + 2.2 * u);
          } else {
            m.mat.color.copy(BAD);
            m.mat.opacity = 0.95 * (1 - u * u);
            m.group.scale.setScalar(1);
            m.group.position.x = m.home + Math.sin(u * Math.PI * 6) * 0.12 * (1 - u);
          }
          if (u >= 1) {
            // vật đã chạm không nhấp nháy lại; Diorama sẽ bỏ nó khỏi danh sách chạm được
            m.mode = "idle";
            m.wanted = false;
            m.k = 0;
          }
        }
        m.rimMat.opacity = m.mat.opacity * 0.32;
        m.group.visible = m.mat.opacity > 0.01 && m.group.scale.x > 0.01;
        m.group.quaternion.copy(camera.quaternion);
      });
    },
  };
}
