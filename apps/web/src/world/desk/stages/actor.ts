/** Một món đồ biết diễn: rơi xuống, nhảy sang chỗ khác, nhún khi được đếm. Lõi bàn học co giãn `root`, ta chỉ động vào `body`. */
import * as THREE from "three";
import { clamp, contact, mix, shared, ss, V } from "../kit";
import { makeProp, type PropOptions } from "../props";
import type { Move, Reel } from "./reel";

/** Khối chỉ để đổ bóng: không ghi màu, không ghi chiều sâu. */
const EGG = shared(new THREE.SphereGeometry(1, 12, 8));
const SHADE = shared(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));

export class Actor {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly size: THREE.Vector3;
  /** Lò xo ép dẹt khi chạm đất. */
  private press = 0;
  private speed = 0;
  private tilt = 0;
  private age = 9;

  constructor(object: THREE.Object3D, size: THREE.Vector3) {
    this.size = size;
    this.body.add(object);
    this.root.add(this.body);
  }

  static prop(key: string, opts?: PropOptions): Actor {
    const p = makeProp(key, opts);
    return new Actor(p.group, p.size);
  }

  /** Cả đám đông: bóng đổ do một khối trứng rất nhẹ lo thay, nên hai mươi quả táo không vẽ hai lần. */
  static crowd(key: string, size: number, total: number): Actor {
    if (total <= 6) return Actor.prop(key, { size });
    const a = Actor.prop(key, { size, detail: 0.5 });
    if (total <= 8) return a;
    a.lightShadow = true;
    const egg = new THREE.Mesh(EGG, SHADE);
    egg.scale.set(a.size.x * 0.45, a.size.y * 0.46, a.size.z * 0.45);
    egg.position.y = a.size.y * 0.47;
    egg.castShadow = true;
    egg.raycast = () => undefined;
    a.body.add(egg);
    return a;
  }
  private lightShadow = false;

  at(x: number, y: number, z: number): this {
    this.root.position.set(x, y, z);
    return this;
  }

  hide(): this {
    this.root.visible = false;
    return this;
  }

  /** Chạm đất: lún xuống rồi nảy tắt dần. */
  thud(force = 1): void {
    this.speed = 3.2 * force;
  }

  /** Lắc đầu nhẹ (chọn chưa đúng). */
  shake(): void {
    this.age = 0;
  }

  tick(dt: number): void {
    // vật giấy tới muộn (nạp động) nên phải tắt bóng ở đây chứ không phải lúc dựng
    if (this.lightShadow) {
      const prop = this.body.children[0]!;
      prop.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.visible) {
          o.castShadow = false;
          this.lightShadow = false;
        }
      });
    }
    if (this.press !== 0 || this.speed !== 0) {
      this.speed += (-420 * this.press - 17 * this.speed) * dt;
      this.press = clamp(this.press + this.speed * dt, -0.2, 0.24);
      if (Math.abs(this.press) < 1e-4 && Math.abs(this.speed) < 1e-2) this.press = this.speed = 0;
    }
    this.age += dt;
    this.tilt = this.age < 0.95 ? 0.11 * Math.sin(this.age * 21) * (1 - this.age / 0.95) : 0;
    this.body.scale.set(1 + this.press * 0.5, 1 - this.press, 1 + this.press * 0.5);
    this.body.rotation.z = this.tilt;
  }

  // ---------------------------------------------------------------- động tác xếp vào cuộn

  /** Rơi từ trên xuống đúng chỗ đang đứng. */
  drop(dur = 0.5, from = 3): Move {
    let y = 0;
    return {
      dur,
      start: () => {
        y = this.root.position.y;
        this.root.visible = true;
      },
      run: (u) => {
        const k = clamp(u / 0.72);
        this.root.position.y = y + from * (1 - k * k);
        const grow = ss(0, 0.3, u);
        this.root.scale.setScalar(Math.max(0.01, grow));
        if (u >= 0.72 && this.landing) {
          this.landing = false;
          this.thud();
        }
        if (u < 0.72) this.landing = true;
        if (u >= 1) this.landing = false;
      },
    };
  }
  private landing = false;

  /** Nảy lên từ mặt bàn như mầm nhú. */
  pop(dur = 0.42): Move {
    return {
      dur,
      start: () => {
        this.root.visible = true;
        this.root.scale.setScalar(0.01);
      },
      run: (u) => this.root.scale.setScalar(Math.max(0.01, 1 + 2.4 * Math.pow(u - 1, 3) + 1.4 * Math.pow(u - 1, 2))),
    };
  }

  /** Nhảy vòng cung tới `to` (đọc lúc bắt đầu, nên đích có thể đang di chuyển trước đó). */
  hopTo(to: () => THREE.Vector3, dur = 0.5, height = 1, scale?: number): Move {
    const from = V();
    const goal = V();
    let s0 = 1;
    return {
      dur,
      start: () => {
        from.copy(this.root.position);
        goal.copy(to());
        s0 = this.root.scale.x;
        this.root.visible = true;
      },
      run: (u) => {
        const k = ss(0, 1, u) * 0.4 + u * 0.6;
        this.root.position.lerpVectors(from, goal, k);
        this.root.position.y += height * 4 * u * (1 - u);
        if (scale !== undefined) this.root.scale.setScalar(mix(s0, scale, k));
      },
      end: () => this.thud(0.7),
    };
  }

  /** Nhún tại chỗ: "một!", "hai!"... */
  hop(dur = 0.4, height = 0.42): Move {
    let y = 0;
    return {
      dur,
      start: () => (y = this.root.position.y),
      run: (u) => (this.root.position.y = y + height * 4 * u * (1 - u)),
      end: () => this.thud(0.6),
    };
  }
}

/** Đếm lại từng món: mỗi món nhún một cái, tổng thời gian không quá `total` giây. */
export function countOff(reel: Reel, actors: readonly Actor[], total = 3.2, height = 0.36): void {
  const dur = clamp(total / Math.max(1, actors.length), 0.17, 0.42);
  for (const a of actors) reel.push(a.hop(dur, height));
}

/**
 * Bóng chạm dưới chân từng món đang đứng ở chỗ của nó, cả đám một lần vẽ. Đậm nhất ở điểm chạm, tan hết trước mép;
 * món nhấc lên hay nhảy đi chỗ khác thì bóng nhạt dần. Trả về hàm gọi mỗi khung hình.
 */
export function groundShadows(parent: THREE.Object3D, actors: readonly Actor[]): () => void {
  const homes = actors.map((a) => a.root.position.clone());
  // contact() tự nhấc vệt bóng lên 0,012: trừ bớt để bóng nằm sát ngay trên chỗ đứng
  const mesh = contact(parent, actors.map((a, i) => [homes[i]!.x, homes[i]!.z, a.size.x * 0.4, a.size.z * 0.4, 1, homes[i]!.y - 0.008]));
  const alpha = mesh.geometry.attributes.color as THREE.BufferAttribute;
  const shown = actors.map(() => 1);
  return () => {
    actors.forEach((a, i) => {
      const away = a.root.visible ? a.root.position.distanceTo(homes[i]!) / a.size.y : 1;
      const next = 0.85 * (1 - ss(0, 0.6, away));
      if (next === shown[i]) return;
      shown[i] = next;
      for (let v = 0; v < 4; v++) alpha.setW(i * 4 + v, next);
      alpha.needsUpdate = true;
    });
  };
}
