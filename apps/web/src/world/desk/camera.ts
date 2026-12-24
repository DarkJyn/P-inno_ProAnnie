/**
 * Máy quay tự khớp: từ hộp nội dung + Annie tính ra chỗ đứng gần nhất mà vẫn thấy trọn, chừa mép bàn có chữ.
 * Di chuyển bằng lò xo tắt dần nên đổi cảnh liên tiếp không bao giờ giật hay kẹt.
 */
import * as THREE from "three";
import { boundsOf, type Pt, type Rect } from "./layout";

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export interface CameraPose {
  position: THREE.Vector3;
  pitch: number;
  yaw: number;
}
export interface FitOptions {
  width: number;
  height: number;
  /** Góc nhìn dọc, độ. */
  fov: number;
  pitch: number;
  yaw?: number;
  insets: Insets;
  /** Chỗ thừa theo chiều dọc dồn lên trên bao nhiêu, 0..1 (0,5 = giữa). */
  biasY?: number;
}

const orient = (pitch: number, yaw: number, out: THREE.Quaternion) => out.setFromEuler(new THREE.Euler(-pitch, yaw, 0, "YXZ"));

/**
 * Lời giải khép kín: mỗi điểm p phải nằm trong hình chóp nhìn đã cắt lề. Với hướng nhìn cố định, mỗi trục cho một
 * chặn tuyến tính lên độ sâu của máy quay; lấy độ sâu gần nhất thoả cả hai trục rồi canh giữa phần dư.
 */
export function fitCamera(points: readonly THREE.Vector3[], o: FitOptions): CameraPose {
  const yaw = o.yaw ?? 0;
  const q = orient(o.pitch, yaw, new THREE.Quaternion());
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
  const ty = Math.tan((o.fov * Math.PI) / 360);
  const tx = (ty * o.width) / o.height;
  const l = tx * ((2 * o.insets.left) / o.width - 1);
  const r = tx * (1 - (2 * o.insets.right) / o.width);
  const b = ty * ((2 * o.insets.bottom) / o.height - 1);
  const t = ty * (1 - (2 * o.insets.top) / o.height);

  // Với độ sâu c của máy quay: cx nằm giữa max(x - r z) + r c và min(x - l z) + l c (tương tự trục dọc).
  let maxR = -Infinity;
  let minL = Infinity;
  let maxT = -Infinity;
  let minB = Infinity;
  let nearest = Infinity;
  for (const p of points) {
    const x = p.dot(right);
    const y = p.dot(up);
    const z = p.dot(fwd);
    maxR = Math.max(maxR, x - r * z);
    minL = Math.min(minL, x - l * z);
    maxT = Math.max(maxT, y - t * z);
    minB = Math.min(minB, y - b * z);
    nearest = Math.min(nearest, z);
  }
  const depth = Math.min((minL - maxR) / (r - l), (minB - maxT) / (t - b), nearest - 4);
  const cx = (maxR + r * depth + minL + l * depth) / 2;
  const cy = THREE.MathUtils.lerp(maxT + t * depth, minB + b * depth, o.biasY ?? 0.5);
  const position = new THREE.Vector3().addScaledVector(right, cx).addScaledVector(up, cy).addScaledVector(fwd, depth);
  return { position, pitch: o.pitch, yaw };
}

/** Lò xo tắt dần tới hạn cho một số. */
class Spring {
  v = 0;
  constructor(public x: number) {}
  step(goal: number, smooth: number, dt: number): number {
    const w = 2 / smooth;
    const k = w * dt;
    const decay = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);
    const d = this.x - goal;
    const tmp = (this.v + w * d) * dt;
    this.v = (this.v - w * tmp) * decay;
    this.x = goal + (d + tmp) * decay;
    return this.x;
  }
  set(x: number) {
    this.x = x;
    this.v = 0;
  }
}

export class SpringVec {
  private s = [new Spring(0), new Spring(0), new Spring(0)] as const;
  readonly value = new THREE.Vector3();
  set(p: THREE.Vector3) {
    this.s[0].set(p.x);
    this.s[1].set(p.y);
    this.s[2].set(p.z);
    this.value.copy(p);
  }
  step(goal: THREE.Vector3, smooth: number, dt: number): THREE.Vector3 {
    return this.value.set(this.s[0].step(goal.x, smooth, dt), this.s[1].step(goal.y, smooth, dt), this.s[2].step(goal.z, smooth, dt));
  }
}

export class CameraRig {
  /** Máy quay đang vẽ. */
  readonly live = new THREE.PerspectiveCamera(28, 1, 1, 200);
  /** Máy quay ở chỗ sẽ tới: dùng để tính vùng chạm và đặt vật điều khiển. */
  readonly goal = new THREE.PerspectiveCamera(28, 1, 1, 200);
  private pose: CameraPose = { position: new THREE.Vector3(0, 6, 20), pitch: 0.3, yaw: 0 };
  private pos = new SpringVec();
  private pitch = new Spring(0.3);
  private yaw = new Spring(0);
  private width = 1;
  private height = 1;

  resize(width: number, height: number, fov: number) {
    this.width = width;
    this.height = height;
    for (const c of [this.live, this.goal]) {
      c.fov = fov;
      c.aspect = width / height;
      c.updateProjectionMatrix();
    }
  }

  aim(pose: CameraPose, snap: boolean) {
    this.pose = pose;
    this.goal.position.copy(pose.position);
    orient(pose.pitch, pose.yaw, this.goal.quaternion);
    this.goal.updateMatrixWorld(true);
    if (!snap) return;
    this.pos.set(pose.position);
    this.pitch.set(pose.pitch);
    this.yaw.set(pose.yaw);
    this.update(0, 0, true);
  }

  update(t: number, dt: number, still: boolean) {
    const smooth = 0.42;
    if (dt > 0) {
      this.pos.step(this.pose.position, smooth, dt);
      this.pitch.step(this.pose.pitch, smooth, dt);
      this.yaw.step(this.pose.yaw, smooth, dt);
    }
    this.live.position.copy(this.pos.value);
    if (!still) {
      // người cầm máy thở rất nhẹ: đủ để cảnh sống, không đủ để vùng chạm lệch
      this.live.position.x += 0.05 * Math.sin(t * 0.4);
      this.live.position.y += 0.03 * Math.sin(t * 0.31);
    }
    orient(this.pitch.x, this.yaw.x, this.live.quaternion);
    this.live.updateMatrixWorld(true);
  }

  toScreen(p: THREE.Vector3, cam: THREE.PerspectiveCamera = this.goal): Pt {
    const q = p.clone().project(cam);
    return [((q.x + 1) / 2) * this.width, ((1 - q.y) / 2) * this.height];
  }

  ray(x: number, y: number, cam: THREE.PerspectiveCamera = this.goal): THREE.Ray {
    const dir = new THREE.Vector3((x / this.width) * 2 - 1, 1 - (y / this.height) * 2, 0.5).unproject(cam).sub(cam.position).normalize();
    return new THREE.Ray(cam.position.clone(), dir);
  }

  /** Số px màn hình của một đơn vị dài đặt tại điểm p. */
  pxPerUnit(p: THREE.Vector3): number {
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.goal.quaternion);
    const depth = Math.max(0.1, p.clone().sub(this.goal.position).dot(fwd));
    return this.height / 2 / Math.tan((this.goal.fov * Math.PI) / 360) / depth;
  }
}

/** 8 góc của hộp. */
export function cornersOf(b: THREE.Box3): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) out.push(new THREE.Vector3(x, y, z));
  return out;
}

const corner = new THREE.Vector3();

/** Mọi điểm góc (đã chiếu lên màn hình) của các mesh nhìn thấy trong cây; bỏ bóng chạm và hạt bay. */
export function screenPoints(o: THREE.Object3D, rig: CameraRig): Pt[] {
  const out: Pt[] = [];
  o.updateWorldMatrix(true, true);
  o.traverseVisible((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh || m.userData.ghost || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox!;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(m.matrixWorld);
      out.push(rig.toScreen(corner));
    }
  });
  return out;
}

export function screenRect(o: THREE.Object3D, rig: CameraRig): Rect | null {
  const pts = screenPoints(o, rig);
  return pts.length ? boundsOf(pts) : null;
}
