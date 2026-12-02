/**
 * Địa hình `coast`: biển bên trái, bờ cát, đồng cỏ, dãy núi phía sau bên phải, sông từ núi ra biển.
 * Sa bàn rộng 10 × 6 (x: -5..5, z: -3..3), mặt cỏ ở y ≈ 0.36, đặt trên một đế đất bo tròn.
 */
import * as THREE from "three";
import { clay, hash, mesh } from "./materials";
import type { TargetSpot } from "./markers";

export interface PlaceAnchors {
  /** Giữa mặt biển (hơi nước bốc lên từ đây). */
  sea: THREE.Vector3;
  sun: THREE.Vector3;
  cloud: THREE.Vector3;
  /** Mặt đất dưới đám mây (mưa rơi xuống đây). */
  ground: THREE.Vector3;
  /** Chỗ trống phía trước để đặt tấm đứng. */
  center: THREE.Vector3;
}

const W = 5;
const D = 3;
const R = 0.9;
export const GRASS_Y = 0.36;
const SEA_Y = 0.2;

/** Đường bờ: x theo z. */
const coastX = (z: number) => -1.25 + 0.42 * Math.sin(z * 1.15 + 0.4) + 0.16 * Math.sin(z * 2.7);

/** Các điểm (x, z) của hình chữ nhật bo góc, ngược chiều kim đồng hồ khi nhìn từ trên. */
function roundedRect(x0: number, x1: number, z0: number, z1: number, r: number): [number, number][] {
  const pts: [number, number][] = [];
  const corner = (cx: number, cz: number, a0: number) => {
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (i / 8) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  };
  corner(x1 - r, z1 - r, 0);
  corner(x0 + r, z1 - r, Math.PI / 2);
  corner(x0 + r, z0 + r, Math.PI);
  corner(x1 - r, z0 + r, (3 * Math.PI) / 2);
  return pts;
}

/** Tấm dày nằm ngang từ đa giác (x, z), mặt trên ở `top`. */
function slab(pts: [number, number][], top: number, height: number, bevel: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 6,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, top - height, 0);
  return g;
}

/** Phần đất liền: bên phải đường bờ (lùi vào `inset`), ba cạnh còn lại theo mép sa bàn bo góc. */
function landShape(inset: number): [number, number][] {
  const pts: [number, number][] = [];
  const zMax = D - 0.02;
  for (let i = 0; i <= 28; i++) {
    const z = zMax - (i / 28) * 2 * zMax;
    pts.push([coastX(z) + inset, z]);
  }
  // mép sau (z = -D) → phải → mép trước (z = +D), bo hai góc phải
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
    pts.push([W - R + Math.cos(a) * R, -D + R + Math.sin(a) * R]);
  }
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2);
    pts.push([W - R + Math.cos(a) * R, D - R + Math.sin(a) * R]);
  }
  return pts;
}

export function buildCoast(): {
  root: THREE.Group;
  anchors: PlaceAnchors;
  /** Vùng chạm của từng vật trong DIORAMA_TARGETS (vocab.ts) cho câu đố "chạm vào vật". */
  targets: Record<string, TargetSpot>;
  /** `flow` 0..1: sông chảy nhanh và sáng hơn khi mưa. */
  update(t: number, dt: number, flow: number): void;
} {
  const root = new THREE.Group();
  const MAT = {
    soil: clay(0xb9835a, { roughness: 0.9, clearcoat: 0 }),
    sea: clay(0x4db8f5, { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.15, sheen: 0 }),
    foam: clay(0xffffff, { roughness: 0.7 }),
    sand: clay(0xffe2a6, { roughness: 0.95, clearcoat: 0 }),
    grass: clay(0x8fdc7a, { roughness: 0.9, clearcoat: 0 }),
    hillA: clay(0x7fc7a2, { roughness: 0.9, clearcoat: 0 }),
    hillB: clay(0x9aa7d6, { roughness: 0.9, clearcoat: 0 }),
    snow: clay(0xffffff, { roughness: 0.8 }),
    river: clay(0x5cc3ff, { roughness: 0.2, clearcoat: 1, emissive: 0x2f8fe0, emissiveIntensity: 0.05 }),
    trunk: clay(0xb57a4a),
    leaf: clay(0x4fbf6b, { roughness: 0.8 }),
    leaf2: clay(0x7bd66a, { roughness: 0.8 }),
    wall: clay(0xfff3dc),
    roof: clay(0xff7a6b),
    boat: clay(0xff8fb1),
    sail: clay(0xffffff, { side: THREE.DoubleSide }),
  };

  const footprint = roundedRect(-W, W, -D, D, R);
  mesh(slab(footprint, 0, 0.75, 0.12), MAT.soil, root);
  const sea = mesh(slab(footprint, SEA_Y, 0.2, 0.05), MAT.sea, root);
  sea.castShadow = false;
  mesh(slab(landShape(-0.55), 0.27, 0.27, 0.06), MAT.sand, root);
  mesh(slab(landShape(0), GRASS_Y, 0.36, 0.1), MAT.grass, root);

  // sóng: vài dải bọt trắng dập dềnh
  const waves: THREE.Mesh[] = [];
  const waveGeo = new THREE.CapsuleGeometry(0.035, 0.55, 4, 10);
  waveGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 7; i++) {
    const z = -2.2 + hash(i, 1) * 4.4;
    const m = mesh(waveGeo, MAT.foam, root, false);
    m.position.set(-4.5 + hash(i, 2) * (coastX(z) + 3.6), SEA_Y + 0.01, z);
    m.scale.set(0.6 + hash(i, 3) * 0.7, 1, 1);
    waves.push(m);
  }

  // thuyền buồm nhỏ
  const boat = new THREE.Group();
  boat.position.set(-3.5, SEA_Y, 1.5);
  root.add(boat);
  const hull = mesh(new THREE.SphereGeometry(0.34, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), MAT.boat, boat);
  hull.scale.set(1.5, 0.75, 0.75);
  hull.position.y = 0.2;
  mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 8), MAT.trunk, boat).position.y = 0.52;
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(0.42, 0);
  sailShape.lineTo(0, 0.56);
  sailShape.closePath();
  mesh(new THREE.ShapeGeometry(sailShape), MAT.sail, boat).position.set(0.04, 0.28, 0);

  // núi
  const peaks: [number, number, number, number, THREE.Material][] = [
    [2.7, -1.75, 1.35, 2.7, MAT.hillB],
    [3.95, -2.0, 1.1, 2.0, MAT.hillA],
    [1.45, -2.15, 1.0, 1.7, MAT.hillA],
  ];
  for (const [x, z, r, h, mat] of peaks) {
    const cone = mesh(new THREE.ConeGeometry(r, h, 28, 1), mat, root);
    cone.position.set(x, GRASS_Y + h / 2 - 0.02, z);
    if (h > 2.2) {
      const cap = mesh(new THREE.ConeGeometry(r * 0.36, h * 0.36, 28, 1), MAT.snow, root);
      cap.position.set(x, GRASS_Y + h * 0.82 + 0.005, z);
      cap.scale.setScalar(1.04);
    }
    mesh(new THREE.SphereGeometry(r * 0.2, 16, 12), h > 2.2 ? MAT.snow : mat, root).position.set(x, GRASS_Y + h - r * 0.13, z);
  }

  // sông: từ chân núi uốn ra biển
  const riverCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.5, 0, -0.75),
    new THREE.Vector3(2.9, 0, 0.1),
    new THREE.Vector3(1.9, 0, 0.75),
    new THREE.Vector3(0.9, 0, 0.35),
    new THREE.Vector3(0.0, 0, 0.95),
    new THREE.Vector3(-0.9, 0, 0.75),
    new THREE.Vector3(-1.75, 0, 0.9),
  ]);
  const river = mesh(new THREE.TubeGeometry(riverCurve, 60, 0.2, 10, false), MAT.river, root, false);
  river.scale.y = 0.14;
  river.position.y = GRASS_Y + 0.012;
  river.receiveShadow = true;
  const ripples: THREE.Mesh[] = [];
  const rippleGeo = new THREE.SphereGeometry(0.07, 10, 8);
  for (let i = 0; i < 10; i++) {
    const m = mesh(rippleGeo, MAT.foam, root, false);
    m.scale.set(1.5, 0.25, 0.8);
    ripples.push(m);
  }

  // cây
  const trees: THREE.Group[] = [];
  const treeAt = (x: number, z: number, s: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x, GRASS_Y, z);
    g.scale.setScalar(s);
    root.add(g);
    mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.5, 10), MAT.trunk, g).position.y = 0.25;
    mesh(new THREE.SphereGeometry(0.38, 20, 16), mat, g).position.y = 0.72;
    mesh(new THREE.SphereGeometry(0.27, 20, 16), mat, g).position.set(0.2, 0.98, 0.05);
    trees.push(g);
  };
  treeAt(0.25, 2.0, 1.0, MAT.leaf);
  treeAt(4.1, 0.9, 1.15, MAT.leaf2);
  treeAt(3.5, 2.2, 0.85, MAT.leaf);
  treeAt(0.2, -1.6, 0.95, MAT.leaf2);

  // ngôi nhà nhỏ
  const house = new THREE.Group();
  house.position.set(2.45, GRASS_Y, 1.75);
  house.rotation.y = -0.35;
  root.add(house);
  mesh(new THREE.BoxGeometry(0.72, 0.5, 0.6), MAT.wall, house).position.y = 0.25;
  const roof = mesh(new THREE.ConeGeometry(0.62, 0.42, 4, 1), MAT.roof, house);
  roof.position.y = 0.71;
  roof.rotation.y = Math.PI / 4;
  mesh(new THREE.BoxGeometry(0.16, 0.26, 0.02), MAT.roof, house, false).position.set(0, 0.13, 0.31);

  const anchors: PlaceAnchors = {
    sea: new THREE.Vector3(-3.25, SEA_Y, 0.2),
    sun: new THREE.Vector3(-3.55, 5.0, -1.4),
    cloud: new THREE.Vector3(1.55, 4.55, -0.35),
    ground: new THREE.Vector3(1.55, GRASS_Y, -0.1),
    center: new THREE.Vector3(-0.1, GRASS_Y, 2.0),
  };

  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const targets: Record<string, TargetSpot> = {
    sun: { pos: anchors.sun.clone(), r: 1.0 },
    sea: { pos: V(-3.6, SEA_Y + 0.15, -0.9), r: 1.1 },
    steam: { pos: anchors.sea.clone().lerp(anchors.cloud, 0.42), r: 0.95 },
    cloud: { pos: anchors.cloud.clone(), r: 1.5 },
    rain: { pos: anchors.cloud.clone().lerp(anchors.ground, 0.62), r: 0.9 },
    river: { pos: V(0.9, GRASS_Y + 0.1, 0.45), r: 0.6 },
    mountain: { pos: V(3.6, GRASS_Y + 1.5, -1.9), r: 0.95 },
    tree: { pos: V(4.1, GRASS_Y + 0.9, 0.9), r: 0.6 },
    house: { pos: V(2.45, GRASS_Y + 0.45, 1.75), r: 0.6 },
    boat: { pos: V(-3.5, SEA_Y + 0.4, 1.5), r: 0.6 },
  };

  let travelled = 0;
  const p = new THREE.Vector3();
  return {
    root,
    anchors,
    targets,
    update(t, dt, flow) {
      waves.forEach((w, i) => {
        w.position.y = SEA_Y + 0.012 + Math.sin(t * 1.4 + i * 1.7) * 0.012;
        w.scale.x = (0.6 + hash(i, 3) * 0.7) * (0.85 + 0.15 * Math.sin(t * 0.9 + i));
      });
      boat.position.y = SEA_Y - 0.03 + Math.sin(t * 1.3) * 0.02;
      boat.rotation.z = Math.sin(t * 1.1) * 0.06;
      trees.forEach((g, i) => (g.rotation.z = Math.sin(t * 1.2 + i * 2) * (0.02 + 0.03 * flow)));
      travelled += dt * (0.07 + 0.22 * flow);
      MAT.river.emissiveIntensity = 0.05 + 0.3 * flow;
      ripples.forEach((m, i) => {
        const u = (travelled + i / ripples.length) % 1;
        riverCurve.getPointAt(u, p);
        m.position.set(p.x, GRASS_Y + 0.035, p.z + (hash(i, 5) - 0.5) * 0.16);
        const s = Math.sin(Math.PI * u);
        m.scale.set(1.5 * s, 0.25 * s, 0.8 * s);
      });
    },
  };
}
