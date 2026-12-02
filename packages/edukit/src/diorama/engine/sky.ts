/**
 * Nhóm hiệu ứng "trời": sun_shine, day, sunset, night. Bốn hiệu ứng dùng chung một giàn (Mặt Trời, Mặt Trăng, sao)
 * và cùng quyết định ánh sáng chung của cảnh (Env) mà engine đọc mỗi khung hình.
 */
import * as THREE from "three";
import type { Env, FxCtx, FxInstance, PlaceAnchors } from "./place";
import { approach, hash, mesh, pop } from "./materials";

type SkyKey = "sun_shine" | "day" | "sunset" | "night";

interface SkyRig {
  object: THREE.Group;
  want: Record<SkyKey, 0 | 1 | 2>;
  instant: boolean;
  /** Hiệu ứng đầu tiên được tạo sẽ là cái gọi update, để giàn chỉ chạy một lần mỗi khung hình. */
  driver: SkyKey | null;
  update(t: number, dt: number): void;
}

const rigs = new WeakMap<PlaceAnchors, SkyRig>();
const STARS = 46;
const dummy = new THREE.Object3D();

function skyRig({ a, env }: FxCtx): SkyRig {
  const found = rigs.get(a);
  if (found) return found;
  const object = new THREE.Group();

  // ----- Mặt Trời -----
  const sun = new THREE.Group();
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
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const r = mesh(rayGeo, rayMat, rays, false);
    r.position.set(Math.cos(ang) * 1.02, Math.sin(ang) * 1.02, 0);
    r.rotation.z = ang - Math.PI / 2;
  }
  const high = a.sun.clone();
  const low = new THREE.Vector3(a.sun.x + 0.9, a.ground.y + 1.15, a.sun.z);

  // vệt nắng chiếu xuống thứ được sưởi ấm (mặt nước nếu có, không thì mặt đất)
  const warmed = a.water ?? a.ground;
  const up = high.clone().sub(warmed);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe07a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = mesh(new THREE.CylinderGeometry(0.3, 1.7, up.length(), 28, 1, true), beamMat, object, false);
  beam.position.copy(warmed).add(high).multiplyScalar(0.5);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up.clone().normalize());
  const glowMat = beamMat.clone();
  const glow = mesh(new THREE.CircleGeometry(1.7, 32), glowMat, object, false);
  glow.rotation.x = -Math.PI / 2;
  glow.position.copy(warmed).setY(warmed.y + 0.03);
  const light = new THREE.PointLight(0xffd27a, 0, 16, 1.6);
  light.position.copy(high);
  object.add(light);

  // ----- Mặt Trăng và sao -----
  const moon = new THREE.Group();
  moon.position.copy(a.moon ?? new THREE.Vector3(-a.sun.x, a.sun.y, a.sun.z));
  object.add(moon);
  const moonMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0b0, emissiveIntensity: 0.55, roughness: 0.7 });
  mesh(new THREE.SphereGeometry(0.55, 32, 24), moonMat, moon, false);
  const crater = new THREE.MeshStandardMaterial({ color: 0xe6d9ae, roughness: 0.9 });
  for (const [x, y, r] of [
    [-0.18, 0.16, 0.13],
    [0.2, -0.05, 0.1],
    [-0.02, -0.26, 0.08],
  ] as const) {
    const c = mesh(new THREE.SphereGeometry(r, 14, 10), crater, moon, false);
    c.position.set(x, y, 0.5);
    c.scale.z = 0.25;
  }
  const starMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
  const stars = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), starMat, STARS);
  stars.frustumCulled = false;
  object.add(stars);

  let sunK = 0;
  let height = 1;
  let shine = 0;
  let moonK = 0;
  let spin = 0;
  const pos = new THREE.Vector3();

  const rig: SkyRig = {
    object,
    want: { sun_shine: 0, day: 0, sunset: 0, night: 0 },
    instant: true,
    driver: null,
    update(t, dt) {
      const w = rig.want;
      const mode: SkyKey | "none" = w.night ? "night" : w.sunset ? "sunset" : w.sun_shine ? "sun_shine" : w.day ? "day" : "none";
      const tSun = mode === "none" || mode === "night" ? 0 : 1;
      const tHeight = mode === "sunset" ? 0 : 1;
      const tShine = w.sun_shine === 2 ? 1 : 0;
      const tMoon = mode === "night" ? 1 : 0;
      const tDay = mode === "night" ? 0.2 : mode === "sunset" ? 0.62 : 1;
      const tWarm = mode === "sunset" ? 1 : 0;
      const active = Math.max(w.sun_shine, w.day, w.sunset, w.night) === 2 ? 1 : 0;
      if (rig.instant) {
        sunK = tSun;
        height = tHeight;
        shine = tShine;
        moonK = tMoon;
        env.daylight = tDay;
        env.warmth = tWarm;
        rig.instant = false;
      } else {
        sunK = approach(sunK, tSun, dt, 2.4);
        height = approach(height, tHeight, dt, 1.2);
        shine = approach(shine, tShine, dt, 2.6);
        moonK = approach(moonK, tMoon, dt, 1.6);
        env.daylight = approach(env.daylight, tDay, dt, 1.4);
        env.warmth = approach(env.warmth, tWarm, dt, 1.4);
      }
      env.sky = mode === "night" ? "night" : mode === "sunset" ? "sunset" : "day";

      spin += dt * (0.25 + 1.0 * shine + 0.3 * active);
      pos.copy(low).lerp(high, height);
      sun.position.copy(pos);
      sun.visible = sunK > 0.01;
      sun.scale.setScalar(pop(sunK) * (1 + 0.05 * shine * Math.sin(t * 3.2)));
      rays.rotation.z = spin;
      rays.scale.setScalar(1 + 0.12 * shine * (0.5 + 0.5 * Math.sin(t * 4)));
      coreMat.emissiveIntensity = 0.4 + 0.5 * shine;
      coreMat.color.setHex(0xffc93c).lerp(new THREE.Color(0xff8a3c), env.warmth * 0.7);
      beamMat.opacity = 0.1 * shine * (0.82 + 0.18 * Math.sin(t * 2.3));
      glowMat.opacity = 0.2 * shine * (0.8 + 0.2 * Math.sin(t * 2.3 + 1));
      beam.visible = glow.visible = shine > 0.01;
      light.intensity = 14 * shine;

      moon.visible = moonK > 0.01;
      moon.scale.setScalar(pop(moonK));
      moon.position.y = (a.moon?.y ?? a.sun.y) + Math.sin(t * 0.6) * 0.04;
      stars.visible = moonK > 0.02;
      for (let i = 0; i < STARS; i++) {
        dummy.position.set(-5.6 + hash(i, 1) * 11.2, 2.6 + hash(i, 2) * 3.8, -3.3 - hash(i, 3));
        dummy.scale.setScalar(moonK * (0.5 + hash(i, 4)) * (0.75 + 0.25 * Math.sin(t * 2.5 + i)));
        dummy.updateMatrix();
        stars.setMatrixAt(i, dummy.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
    },
  };
  rigs.set(a, rig);
  return rig;
}

function skyFx(key: SkyKey): (ctx: FxCtx) => FxInstance {
  return (ctx) => {
    const rig = skyRig(ctx);
    const owner = rig.driver === null;
    if (owner) rig.driver = key;
    const focus = key === "night" ? (ctx.a.moon ?? ctx.a.sun).clone() : ctx.a.sun.clone().lerp(ctx.a.water ?? ctx.a.ground, key === "sun_shine" ? 0.45 : 0.15);
    return {
      object: owner ? rig.object : new THREE.Group(),
      focus,
      setLevel(level, instant) {
        rig.want[key] = level;
        rig.instant ||= instant;
      },
      setQuality: () => {},
      update: (t, dt) => {
        if (rig.driver === key) rig.update(t, dt);
      },
    };
  };
}

export const sunShine = skyFx("sun_shine");
export const day = skyFx("day");
export const sunset = skyFx("sunset");
export const night = skyFx("night");

/** Ánh sáng mặc định khi chưa có hiệu ứng trời nào: ban ngày. */
export const defaultEnv = (): Env => ({ daylight: 1, warmth: 0, sky: "day" });
