/**
 * Cây lớn lên (địa hình `garden`): seed → sprout → grow → bloom → fruit → leaves_fall.
 * Sáu hiệu ứng điều khiển chung MỘT cây theo một tham số "giai đoạn" liên tục, nên cây lớn dần chứ không nhảy hình.
 * Cây mọc ngay tại mặt cắt của luống đất để bé thấy cả hạt và rễ dưới đất.
 */
import * as THREE from "three";
import type { FxCtx, FxInstance, PlaceAnchors } from "./place";
import { approach, clay, hash, mesh, pop, smooth } from "./materials";
import { dummy } from "./weather";

const STAGES = ["seed", "sprout", "grow", "bloom", "fruit", "leaves_fall"] as const;
type Stage = (typeof STAGES)[number];

interface PlantRig {
  object: THREE.Group;
  want: Record<Stage, 0 | 1 | 2>;
  instant: boolean;
  driver: Stage | null;
  update(t: number, dt: number): void;
}
const rigs = new WeakMap<PlaceAnchors, PlantRig>();

/** Chiều cao thân theo giai đoạn (0 hạt … 5 rụng lá). */
const stemHeight = (s: number) => (s < 0.4 ? 0 : s < 1 ? 0.55 * smooth((s - 0.4) / 0.6) : s < 2 ? 0.55 + 1.2 * smooth(s - 1) : 1.75 + 0.3 * smooth(s - 2));

function plantRig(a: PlaceAnchors): PlantRig {
  const found = rigs.get(a);
  if (found) return found;
  const object = new THREE.Group();
  object.position.copy(a.plant ?? a.center);
  const MAT = {
    seed: clay(0x9a6a3c, { roughness: 0.7 }),
    root: clay(0xf1dfc0, { roughness: 0.8 }),
    stem: clay(0x56b85f, { roughness: 0.7 }),
    leaf: clay(0x6fd06b, { roughness: 0.75 }),
    petal: clay(0xff8fb1),
    heart: clay(0xffc93c),
    fruit: clay(0xff5d5d, { roughness: 0.35, clearcoat: 0.8 }),
    dry: clay(0xf0a64a, { roughness: 0.8 }),
  };

  const seed = mesh(new THREE.SphereGeometry(0.17, 20, 14), MAT.seed, object);
  seed.scale.set(1.25, 0.85, 0.9);
  seed.position.y = -0.5;

  // rễ: một rễ cái đâm xuống, hai rễ con toả ra
  const rootGeo = new THREE.CylinderGeometry(0.05, 0.015, 1, 8);
  rootGeo.translate(0, -0.5, 0);
  const roots = [0, 0.75, -0.75].map((tilt, i) => {
    const r = mesh(rootGeo, MAT.root, object, false);
    r.position.y = i === 0 ? -0.55 : -0.72;
    r.rotation.z = tilt;
    return r;
  });

  const stemGeo = new THREE.CylinderGeometry(0.06, 0.085, 1, 10);
  stemGeo.translate(0, 0.5, 0);
  const stem = mesh(stemGeo, MAT.stem, object);
  stem.position.y = -0.42;

  const leafGeo = new THREE.SphereGeometry(0.3, 16, 12);
  const leaves = Array.from({ length: 6 }, (_, i) => {
    const l = mesh(leafGeo, MAT.leaf, object);
    l.userData.side = i % 2 ? 1 : -1;
    l.userData.at = 0.3 + Math.floor(i / 2) * 0.24; // vị trí dọc thân (tỉ lệ)
    return l;
  });

  const flower = new THREE.Group();
  object.add(flower);
  mesh(new THREE.SphereGeometry(0.17, 16, 12), MAT.heart, flower);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const p = mesh(new THREE.SphereGeometry(0.17, 14, 10), MAT.petal, flower);
    p.position.set(Math.cos(ang) * 0.25, Math.sin(ang) * 0.25, 0);
    p.scale.z = 0.45;
  }

  const fruits = [
    [0.36, 0.62],
    [-0.38, 0.5],
    [0.3, 0.86],
  ].map(([x, at]) => {
    const g = mesh(new THREE.SphereGeometry(0.2, 18, 14), MAT.fruit, object);
    g.userData.x = x;
    g.userData.at = at;
    return g;
  });

  const FALL = 12;
  const falling = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 8, 6), MAT.dry, FALL);
  falling.frustumCulled = false;
  object.add(falling);

  let k = 0;
  let stage = 0;
  let act = 0;
  const rig: PlantRig = {
    object,
    want: { seed: 0, sprout: 0, grow: 0, bloom: 0, fruit: 0, leaves_fall: 0 },
    instant: true,
    driver: null,
    update(t, dt) {
      // giai đoạn đích = hiệu ứng cây đang có mức > 0 (chỉ một, vì cùng nhóm thì thay nhau)
      let target = -1;
      let lvl = 0;
      STAGES.forEach((s, i) => {
        if (rig.want[s] > 0) {
          target = i;
          lvl = rig.want[s];
        }
      });
      const tk = target >= 0 ? 1 : 0;
      if (rig.instant) {
        k = tk;
        if (target >= 0) stage = target;
        act = lvl === 2 ? 1 : 0;
        rig.instant = false;
      } else {
        k = approach(k, tk, dt, 3);
        if (target >= 0) stage = approach(stage, target, dt, 0.9);
        act = approach(act, lvl === 2 ? 1 : 0, dt, 2.6);
      }
      object.visible = k > 0.01;
      const sway = Math.sin(t * 1.5) * 0.03 * (1 + act);
      const h = stemHeight(stage);

      seed.scale.set(1.25, 0.85, 0.9).multiplyScalar(pop(k) * (1 - 0.75 * smooth(stage - 0.3)));
      roots.forEach((r, i) => {
        const len = i === 0 ? 1.1 * smooth(stage / 1.6) : 0.7 * smooth((stage - 1) / 1.5);
        r.visible = len > 0.02;
        r.scale.set(1 + 0.5 * smooth(stage / 3), Math.max(0.02, len), 1 + 0.5 * smooth(stage / 3));
      });
      stem.visible = h > 0.02;
      stem.scale.set(0.7 + 0.5 * smooth(stage / 3), Math.max(0.02, h + 0.42), 0.7 + 0.5 * smooth(stage / 3));
      stem.rotation.z = sway;

      // lá: mọc dần theo giai đoạn; ở "rụng lá" thì khô lại và co đi
      const dry = smooth(stage - 4);
      MAT.leaf.color.setHex(0x6fd06b).lerp(new THREE.Color(0xf0a64a), dry);
      leaves.forEach((l, i) => {
        const grown = pop((stage - 0.75 - Math.floor(i / 2) * 0.5) / 0.6) * (1 - 0.85 * dry);
        const side = l.userData.side as number;
        l.visible = grown > 0.02;
        l.position.set(side * (0.3 + 0.08 * grown), -0.42 + (h + 0.42) * (l.userData.at as number) + 0.05, 0);
        l.scale.set(1.15 * grown, 0.42 * grown, 0.7 * grown);
        l.rotation.z = side * -0.5 + sway * 2;
      });

      const bloom = pop((stage - 2.3) / 0.6) * (1 - smooth((stage - 3.3) / 0.6));
      flower.visible = bloom > 0.02;
      flower.position.set(Math.sin(sway) * h, h + 0.1, 0.05);
      flower.scale.setScalar(bloom * (1 + 0.06 * act * Math.sin(t * 3)));
      flower.rotation.z = t * 0.2;

      fruits.forEach((g, i) => {
        const ripe = pop((stage - 3.25 - i * 0.12) / 0.6);
        g.visible = ripe > 0.02;
        g.position.set(g.userData.x as number, -0.42 + (h + 0.42) * (g.userData.at as number), 0.12);
        g.scale.setScalar(ripe);
      });

      falling.visible = dry > 0.02;
      for (let i = 0; i < FALL; i++) {
        const u = (t * (0.18 + 0.08 * hash(i, 1)) + hash(i, 2)) % 1;
        dummy.position.set((hash(i, 3) - 0.5) * 1.6 + Math.sin(t * 2 + i) * 0.2, h * (1 - u) + 0.1, 0.1 + hash(i, 4) * 0.3);
        dummy.rotation.set(t + i, 0, t * 1.5 + i);
        dummy.scale.set(1.2, 0.35, 0.8).multiplyScalar(dry * Math.sin(Math.PI * u));
        dummy.updateMatrix();
        falling.setMatrixAt(i, dummy.matrix);
      }
      falling.instanceMatrix.needsUpdate = true;
    },
  };
  rigs.set(a, rig);
  return rig;
}

function plantFx(key: Stage): (ctx: FxCtx) => FxInstance {
  return ({ a }) => {
    const rig = plantRig(a);
    const owner = rig.driver === null;
    if (owner) rig.driver = key;
    const at = a.plant ?? a.center;
    return {
      object: owner ? rig.object : new THREE.Group(),
      focus: at.clone().setY(at.y + (key === "seed" || key === "sprout" ? -0.2 : 1.2)),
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

export const PLANT_FX: Record<Stage, (ctx: FxCtx) => FxInstance> = {
  seed: plantFx("seed"),
  sprout: plantFx("sprout"),
  grow: plantFx("grow"),
  bloom: plantFx("bloom"),
  fruit: plantFx("fruit"),
  leaves_fall: plantFx("leaves_fall"),
};
