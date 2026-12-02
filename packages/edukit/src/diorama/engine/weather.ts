/**
 * Năm hiệu ứng của ví dụ "vì sao trời mưa": sun_shine, evaporate, cloud_form, cloud_dark, rain.
 * Mỗi hiệu ứng tự biết chỗ của mình qua các "neo" của địa hình (PlaceAnchors).
 * Mức 0 = tắt, 1 = kết quả còn lại của bước trước (tĩnh nhẹ), 2 = đang diễn (chuyển động mạnh).
 */
import * as THREE from "three";
import type { QualityTier } from "../quality";
import type { PlaceAnchors } from "./coast";
import { approach, clay, hash, mesh, pop, smooth } from "./materials";

export interface FxInstance {
  object: THREE.Object3D;
  setLevel(level: 0 | 1 | 2, instant: boolean): void;
  update(t: number, dt: number): void;
  setQuality(tier: QualityTier): void;
  /** Chỗ camera lướt tới khi hiệu ứng đang diễn. */
  focus: THREE.Vector3;
}

/** Hai giá trị mượt: `k` có mặt (0..1), `a` đang diễn (0..1). */
function fader(rateK = 3.2, rateA = 2.6) {
  const f = {
    k: 0,
    a: 0,
    tk: 0,
    ta: 0,
    set(level: 0 | 1 | 2, instant: boolean) {
      f.tk = level > 0 ? 1 : 0;
      f.ta = level === 2 ? 1 : 0;
      if (instant) {
        f.k = f.tk;
        f.a = f.ta;
      }
    },
    step(dt: number) {
      f.k = approach(f.k, f.tk, dt, rateK);
      f.a = approach(f.a, f.ta, dt, rateA);
    },
  };
  return f;
}

const dummy = new THREE.Object3D();
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

/* ------------------------------ Mặt Trời ------------------------------ */

function sunShine(a: PlaceAnchors): FxInstance {
  const object = new THREE.Group();
  const f = fader();
  const sun = new THREE.Group();
  sun.position.copy(a.sun);
  object.add(sun);
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xffc93c, emissive: 0xff9d00, emissiveIntensity: 0.45, roughness: 0.45 });
  mesh(new THREE.SphereGeometry(0.62, 40, 28), coreMat, sun, false);
  const dark = new THREE.MeshStandardMaterial({ color: 0x7a4a12, roughness: 0.4 });
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.055, 12, 10), dark, sun, false).position.set(s * 0.2, 0.1, 0.57);
  const smile = mesh(new THREE.TorusGeometry(0.15, 0.028, 8, 20, Math.PI), dark, sun, false);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.06, 0.58);
  const rays = new THREE.Group();
  sun.add(rays);
  const rayGeo = new THREE.CapsuleGeometry(0.075, 0.26, 6, 12);
  const rayMat = new THREE.MeshStandardMaterial({ color: 0xffd65c, emissive: 0xffa400, emissiveIntensity: 0.35, roughness: 0.5 });
  const N = 10;
  for (let i = 0; i < N; i++) {
    const ang = (i / N) * Math.PI * 2;
    const r = mesh(rayGeo, rayMat, rays, false);
    r.position.set(Math.cos(ang) * 1.02, Math.sin(ang) * 1.02, 0);
    r.rotation.z = ang - Math.PI / 2;
  }

  // vệt nắng chiếu xuống mặt biển
  const up = a.sun.clone().sub(a.sea);
  const len = up.length();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe07a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = mesh(new THREE.CylinderGeometry(0.3, 1.7, len, 28, 1, true), beamMat, object, false);
  beam.position.copy(a.sea).add(a.sun).multiplyScalar(0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up.normalize());
  const glowMat = beamMat.clone();
  const glow = mesh(new THREE.CircleGeometry(1.7, 32), glowMat, object, false);
  glow.rotation.x = -Math.PI / 2;
  glow.position.copy(a.sea).setY(a.sea.y + 0.02);
  const light = new THREE.PointLight(0xffd27a, 0, 16, 1.6);
  light.position.copy(a.sun);
  object.add(light);

  let spin = 0;
  return {
    object,
    focus: a.sun.clone().lerp(a.sea, 0.45),
    setLevel: (l, i) => f.set(l, i),
    setQuality: () => {},
    update(t, dt) {
      f.step(dt);
      spin += dt * (0.25 + 1.0 * f.a);
      sun.visible = f.k > 0.01;
      sun.scale.setScalar(pop(f.k) * (1 + 0.05 * f.a * Math.sin(t * 3.2)));
      rays.rotation.z = spin;
      rays.scale.setScalar(1 + 0.12 * f.a * (0.5 + 0.5 * Math.sin(t * 4)));
      coreMat.emissiveIntensity = 0.4 + 0.5 * f.a;
      beamMat.opacity = 0.2 * f.a * (0.82 + 0.18 * Math.sin(t * 2.3));
      glowMat.opacity = 0.3 * f.a * (0.8 + 0.2 * Math.sin(t * 2.3 + 1));
      beam.visible = glow.visible = f.a > 0.01;
      light.intensity = 14 * f.a;
    },
  };
}

/* ------------------------------ Bốc hơi ------------------------------ */

function evaporate(a: PlaceAnchors): FxInstance {
  const MAX = 60;
  const f = fader();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72, depthWrite: false });
  const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 12, 10), mat, MAX);
  puffs.frustumCulled = false;
  let share = 1;
  const top = a.cloud.clone().setY(a.cloud.y - 0.55);
  return {
    object: puffs,
    focus: a.sea.clone().lerp(a.cloud, 0.4),
    setLevel: (l, i) => f.set(l, i),
    setQuality: (tier) => (share = tier >= 1 ? 0.5 : 1),
    update(t, dt) {
      f.step(dt);
      const n = Math.round(MAX * share * (0.22 * f.k + 0.78 * f.a));
      puffs.visible = n > 0;
      puffs.count = n;
      const speed = 0.11 + 0.1 * f.a;
      for (let i = 0; i < n; i++) {
        const u = (t * speed * (0.8 + 0.4 * hash(i, 1)) + hash(i, 2)) % 1;
        // xuất phát rải trên mặt biển, lên cao thì tụ dần về chỗ đám mây
        const sx = a.sea.x + (hash(i, 3) - 0.5) * 2.6;
        const sz = a.sea.z + (hash(i, 4) - 0.5) * 3.6;
        const pull = u * u;
        const wob = Math.sin(t * 2.2 + i * 1.9) * 0.14 * (1 - u);
        dummy.position.set(sx + (top.x - sx) * pull + wob, a.sea.y + (top.y - a.sea.y) * u, sz + (top.z - sz) * pull);
        dummy.scale.setScalar(Math.sin(Math.PI * Math.min(1, u * 1.05)) * (0.7 + 0.8 * hash(i, 5)));
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        puffs.setMatrixAt(i, dummy.matrix);
      }
      puffs.instanceMatrix.needsUpdate = true;
    },
  };
}

/* ------------------------------ Đám mây (dùng chung) ------------------------------ */

interface CloudRig {
  group: THREE.Group;
  formT: number;
  formA: number;
  darkT: number;
  darkA: number;
  instant: boolean;
  /** Mức xám hiện tại 0..1 (mưa đọc để biết mây to cỡ nào). */
  dark: number;
  update(t: number, dt: number): void;
}
const rigs = new WeakMap<PlaceAnchors, CloudRig>();

const PUFFS: [number, number, number, number][] = [
  [0, 0, 0, 0.95],
  [-0.95, -0.12, 0.1, 0.72],
  [0.95, -0.1, 0.05, 0.76],
  [-0.45, 0.42, -0.1, 0.7],
  [0.5, 0.48, 0, 0.72],
  [-1.62, -0.28, 0, 0.48],
  [1.66, -0.26, 0, 0.5],
  [0, -0.22, 0.48, 0.68],
];
const WHITE = new THREE.Color(0xffffff);
const GREY = new THREE.Color(0x6f7c98);

function cloudRig(a: PlaceAnchors): CloudRig {
  const found = rigs.get(a);
  if (found) return found;
  const group = new THREE.Group();
  group.position.copy(a.cloud);
  const mat = clay(0xffffff, { roughness: 0.9, clearcoat: 0.1 });
  const balls = PUFFS.map(([x, y, z, r]) => {
    const m = mesh(new THREE.SphereGeometry(r, 28, 20), mat, group);
    m.position.set(x, y, z);
    m.receiveShadow = false;
    return m;
  });
  let presence = 0;
  let act = 0;
  let darkA = 0;
  const rig: CloudRig = {
    group,
    formT: 0,
    formA: 0,
    darkT: 0,
    darkA: 0,
    instant: false,
    dark: 0,
    update(t, dt) {
      const pT = Math.max(rig.formT, rig.darkT);
      const aT = Math.max(rig.formA, rig.darkA);
      if (rig.instant) {
        presence = pT;
        act = aT;
        rig.dark = rig.darkT;
        darkA = rig.darkA;
        rig.instant = false;
      } else {
        presence = approach(presence, pT, dt, 1.5);
        act = approach(act, aT, dt, 2.6);
        rig.dark = approach(rig.dark, rig.darkT, dt, 1.1);
        darkA = approach(darkA, rig.darkA, dt, 2.6);
      }
      group.visible = presence > 0.01;
      mat.color.copy(WHITE).lerp(GREY, rig.dark);
      const grow = 1 + 0.25 * rig.dark;
      group.position.set(a.cloud.x, a.cloud.y - 0.12 * rig.dark + Math.sin(t * 0.9) * 0.05, a.cloud.z);
      group.scale.set(grow * (1 + 0.035 * act * Math.sin(t * 2.4)), grow * (1 - 0.03 * act * Math.sin(t * 2.4)) * (1 - 0.04 * darkA * Math.abs(Math.sin(t * 5))), grow);
      balls.forEach((m, i) => m.scale.setScalar(pop(presence * 1.9 - i * 0.11)));
    },
  };
  rigs.set(a, rig);
  return rig;
}

function cloudForm(a: PlaceAnchors): FxInstance {
  const rig = cloudRig(a);
  return {
    object: rig.group,
    focus: a.cloud.clone(),
    setLevel(l, instant) {
      rig.formT = l > 0 ? 1 : 0;
      rig.formA = l === 2 ? 1 : 0;
      rig.instant ||= instant;
    },
    setQuality: () => {},
    // đám mây dùng chung cho cloud_form và cloud_dark; chỉ cập nhật một lần mỗi khung hình ở đây
    update: (t, dt) => rig.update(t, dt),
  };
}

function cloudDark(a: PlaceAnchors): FxInstance {
  const rig = cloudRig(a);
  return {
    object: new THREE.Group(),
    focus: a.cloud.clone(),
    setLevel(l, instant) {
      rig.darkT = l > 0 ? 1 : 0;
      rig.darkA = l === 2 ? 1 : 0;
      rig.instant ||= instant;
    },
    setQuality: () => {},
    update: () => {},
  };
}

/* ------------------------------ Mưa ------------------------------ */

function rain(a: PlaceAnchors): FxInstance {
  const MAX = 250;
  const RINGS = 14;
  const f = fader(3.2, 2.2);
  const object = new THREE.Group();
  const dropMat = new THREE.MeshStandardMaterial({ color: 0x4da3ff, emissive: 0x1f6fd6, emissiveIntensity: 0.35, roughness: 0.25 });
  const drops = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.03, 0.2, 3, 8), dropMat, MAX);
  drops.frustumCulled = false;
  object.add(drops);
  const ringGeo = new THREE.TorusGeometry(0.12, 0.014, 6, 18);
  ringGeo.rotateX(Math.PI / 2);
  const rings = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }), RINGS);
  rings.frustumCulled = false;
  object.add(rings);
  let share = 1;
  const rig = cloudRig(a);
  const fromY = a.cloud.y - 0.6;
  return {
    object,
    focus: a.cloud.clone().lerp(a.ground, 0.5),
    setLevel: (l, i) => f.set(l, i),
    setQuality: (tier) => (share = tier >= 1 ? 0.5 : 1),
    update(t, dt) {
      f.step(dt);
      const n = Math.round(MAX * share * (0.3 * f.k + 0.7 * f.a));
      object.visible = n > 0;
      drops.count = n;
      const spread = 1 + 0.25 * rig.dark;
      for (let i = 0; i < n; i++) {
        const u = (t * (0.95 + 0.3 * hash(i, 1)) + hash(i, 2)) % 1;
        const x = a.cloud.x + (hash(i, 3) - 0.5) * 3.7 * spread;
        const z = a.cloud.z + (hash(i, 4) - 0.5) * 1.9 * spread;
        dummy.position.set(x - 0.28 * u, fromY + (a.ground.y - fromY) * u, z);
        dummy.rotation.set(0, 0, -0.1);
        dummy.scale.setScalar(smooth(u * 8));
        dummy.updateMatrix();
        drops.setMatrixAt(i, dummy.matrix);
      }
      drops.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < RINGS; i++) {
        if (n === 0) {
          rings.setMatrixAt(i, HIDE);
          continue;
        }
        const v = (t * 1.3 + hash(i, 6)) % 1;
        const cycle = Math.floor(t * 1.3 + hash(i, 6));
        dummy.position.set(
          a.cloud.x - 0.28 + (hash(i + cycle * 7, 7) - 0.5) * 3.5 * spread,
          a.ground.y + 0.03,
          a.cloud.z + (hash(i + cycle * 7, 8) - 0.5) * 1.8 * spread,
        );
        dummy.rotation.set(0, 0, 0);
        const s = (0.3 + 1.5 * v) * f.k;
        dummy.scale.set(s, 1 - v, s);
        dummy.updateMatrix();
        rings.setMatrixAt(i, dummy.matrix);
      }
      rings.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Khóa ở đây phải khớp với DIORAMA_FX (vocab.ts). */
export const FX_FACTORIES: Record<string, (a: PlaceAnchors) => FxInstance> = {
  sun_shine: sunShine,
  evaporate,
  cloud_form: cloudForm,
  cloud_dark: cloudDark,
  rain,
};
