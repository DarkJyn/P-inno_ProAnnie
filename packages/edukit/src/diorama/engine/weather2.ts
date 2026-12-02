/** Thời tiết bổ sung: snow, lightning, rainbow, wind; và hiệu ứng "thụ động" (địa hình tự diễn theo mức). */
import * as THREE from "three";
import type { FxCtx, FxInstance } from "./place";
import { hash, mesh, pop } from "./materials";
import { HIDE, cloudRig, dummy, fader } from "./weather";

/** Hiệu ứng không có vật thể riêng: địa hình đọc mức của nó trong `Levels` (sông chảy, Trái Đất quay…). */
export function passive(focus: (ctx: FxCtx) => THREE.Vector3): (ctx: FxCtx) => FxInstance {
  return (ctx) => ({
    object: new THREE.Group(),
    focus: focus(ctx).clone(),
    setLevel: () => {},
    setQuality: () => {},
    update: () => {},
  });
}

export function snow({ a }: FxCtx): FxInstance {
  const MAX = 170;
  const f = fader(3.2, 2.2);
  const object = new THREE.Group();
  const flakes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX);
  flakes.frustumCulled = false;
  object.add(flakes);
  // lớp tuyết phủ dần trên mặt đất dưới đám mây
  const coverMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0 });
  const cover = mesh(new THREE.CircleGeometry(2.1, 36), coverMat, object, false);
  cover.rotation.x = -Math.PI / 2;
  cover.position.copy(a.ground).setY(a.ground.y + 0.025);
  cover.scale.set(1, 0.55, 1);
  let share = 1;
  let covered = 0;
  const rig = cloudRig(a);
  const fromY = a.cloud.y - 0.6;
  return {
    object,
    focus: a.cloud.clone().lerp(a.ground, 0.5),
    setLevel(l, instant) {
      f.set(l, instant);
      if (instant) covered = l > 0 ? 1 : 0;
    },
    setQuality: (tier) => (share = tier >= 1 ? 0.5 : 1),
    update(t, dt) {
      f.step(dt);
      covered = Math.min(1, Math.max(0, covered + dt * (f.tk > 0 ? 0.22 : -0.5)));
      coverMat.opacity = 0.9 * covered;
      cover.visible = covered > 0.01;
      const n = Math.round(MAX * share * (0.35 * f.k + 0.65 * f.a));
      flakes.visible = n > 0;
      flakes.count = n;
      const spread = 1 + 0.25 * rig.dark;
      for (let i = 0; i < n; i++) {
        const u = (t * (0.16 + 0.07 * hash(i, 1)) + hash(i, 2)) % 1;
        dummy.position.set(
          a.cloud.x + (hash(i, 3) - 0.5) * 3.9 * spread + Math.sin(t * 1.3 + i) * 0.18,
          fromY + (a.ground.y - fromY) * u,
          a.cloud.z + (hash(i, 4) - 0.5) * 2.0 * spread,
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar((0.6 + 0.8 * hash(i, 5)) * Math.min(1, u * 10));
        dummy.updateMatrix();
        flakes.setMatrixAt(i, dummy.matrix);
      }
      flakes.instanceMatrix.needsUpdate = true;
    },
  };
}

export function lightning({ a }: FxCtx): FxInstance {
  const f = fader();
  const object = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffe75c });
  // tia chớp gấp khúc từ đáy mây xuống đất
  const top = a.cloud.y - 0.7;
  const span = top - a.ground.y;
  const xs = [0.1, -0.35, 0.25, -0.2, 0.05];
  for (let i = 0; i < xs.length - 1; i++) {
    const p0 = new THREE.Vector3(a.cloud.x + xs[i]!, top - (span * i) / (xs.length - 1), a.cloud.z + 0.5);
    const p1 = new THREE.Vector3(a.cloud.x + xs[i + 1]!, top - (span * (i + 1)) / (xs.length - 1), a.cloud.z + 0.5);
    const seg = mesh(new THREE.CylinderGeometry(0.075 - i * 0.012, 0.06 - i * 0.012, p0.distanceTo(p1) + 0.05, 6), mat, object, false);
    seg.position.copy(p0).add(p1).multiplyScalar(0.5);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p0.clone().sub(p1).normalize());
  }
  const flash = new THREE.PointLight(0xfff3b0, 0, 18, 1.2);
  flash.position.set(a.cloud.x, a.cloud.y - 1.2, a.cloud.z + 1);
  object.add(flash);
  return {
    object,
    focus: a.cloud.clone().lerp(a.ground, 0.4),
    setLevel: (l, i) => f.set(l, i),
    setQuality: () => {},
    update(t, dt) {
      f.step(dt);
      // hai nhát chớp ngắn mỗi chu kỳ ~1.6 giây; tư thế tĩnh (giảm chuyển động) thì tia chớp hiện sẵn
      const u = (t * 0.62) % 1;
      const on = f.a > 0.5 && (dt === 0 || u < 0.09 || (u > 0.16 && u < 0.22));
      object.visible = on;
      flash.intensity = on ? 30 : 0;
    },
  };
}

const RAINBOW = [0xff5d5d, 0xffa94d, 0xffe066, 0x69db7c, 0x4dabf7, 0x9775fa];

export function rainbow({ a }: FxCtx): FxInstance {
  const f = fader(1.6, 2.6);
  const object = new THREE.Group();
  const at = a.rainbow ?? new THREE.Vector3(a.ground.x, a.ground.y, a.ground.z - 2);
  object.position.copy(at);
  const mats = RAINBOW.map((color, i) => {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0 });
    mesh(new THREE.TorusGeometry(2.7 - i * 0.14, 0.075, 8, 48, Math.PI), m, object, false);
    return m;
  });
  return {
    object,
    focus: at.clone().setY(at.y + 2.2),
    setLevel: (l, i) => f.set(l, i),
    setQuality: () => {},
    update(t, dt) {
      f.step(dt);
      object.visible = f.k > 0.01;
      // mọc lên từ mặt đất
      object.scale.set(1, pop(f.k), 1);
      mats.forEach((m, i) => (m.opacity = 0.88 * f.k * (1 - 0.1 * f.a * (0.5 + 0.5 * Math.sin(t * 3 + i)))));
    },
  };
}

export function wind({ a }: FxCtx): FxInstance {
  const MAX = 16;
  const f = fader();
  const geo = new THREE.CapsuleGeometry(0.03, 0.9, 3, 8);
  geo.rotateZ(Math.PI / 2);
  const streaks = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }), MAX);
  streaks.frustumCulled = false;
  return {
    object: streaks,
    focus: a.ground.clone().setY(a.ground.y + 1.6),
    setLevel: (l, i) => f.set(l, i),
    setQuality: () => {},
    update(t, dt) {
      f.step(dt);
      const n = Math.round(MAX * (0.3 * f.k + 0.7 * f.a));
      streaks.visible = n > 0;
      streaks.count = MAX;
      for (let i = 0; i < MAX; i++) {
        if (i >= n) {
          streaks.setMatrixAt(i, HIDE);
          continue;
        }
        const u = (t * (0.35 + 0.25 * hash(i, 1)) + hash(i, 2)) % 1;
        dummy.position.set(-5.5 + 11 * u, a.ground.y + 0.6 + hash(i, 3) * 3.2 + Math.sin(u * 9 + i) * 0.12, -2.2 + hash(i, 4) * 4.6);
        dummy.rotation.set(0, 0, Math.cos(u * 9 + i) * 0.12);
        dummy.scale.set((0.6 + hash(i, 5)) * Math.sin(Math.PI * u), 1, 1);
        dummy.updateMatrix();
        streaks.setMatrixAt(i, dummy.matrix);
      }
      streaks.instanceMatrix.needsUpdate = true;
    },
  };
}
