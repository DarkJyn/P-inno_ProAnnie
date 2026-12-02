/**
 * Các địa hình của Diorama. Mỗi builder dựng một sa bàn 10 × 6 từ khối cơ bản và khai báo:
 * - `anchors`: chỗ các hiệu ứng tự tìm tới;
 * - `targets`: vùng chạm cho câu đố (đúng các khóa của DIORAMA_TARGETS thuộc địa hình đó; có test kiểm).
 */
import * as THREE from "three";
import type { DioramaPlace } from "../vocab";
import { GRASS_Y, buildCoast, roundedRect, slab } from "./coast";
import { approach, clay, hash, mesh } from "./materials";
import type { TargetSpot } from "./markers";
import type { Levels, Place, PlaceAnchors } from "./place";

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const W = 5;
const D = 3;
const R = 0.9;

const SOIL = () => clay(0xb9835a, { roughness: 0.9, clearcoat: 0 });
const GRASS = () => clay(0x8fdc7a, { roughness: 0.9, clearcoat: 0 });

/** Cây khối tròn; trả group để địa hình cho lay theo gió. */
function tree(parent: THREE.Object3D, x: number, y: number, z: number, s: number, leaf: THREE.Material, trunk: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  parent.add(g);
  mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.5, 10), trunk, g).position.y = 0.25;
  mesh(new THREE.SphereGeometry(0.38, 20, 16), leaf, g).position.y = 0.72;
  mesh(new THREE.SphereGeometry(0.27, 20, 16), leaf, g).position.set(0.2, 0.98, 0.05);
  return g;
}

function flowerAt(parent: THREE.Object3D, x: number, y: number, z: number, color: number, stem: THREE.Material, heart: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), stem, g, false).position.y = 0.15;
  const petal = clay(color);
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    mesh(new THREE.SphereGeometry(0.075, 10, 8), petal, g, false).position.set(Math.cos(ang) * 0.09, 0.33, Math.sin(ang) * 0.09);
  }
  mesh(new THREE.SphereGeometry(0.06, 10, 8), heart, g, false).position.y = 0.35;
  return g;
}

const sway = (items: THREE.Object3D[], t: number, wind: number) =>
  items.forEach((g, i) => (g.rotation.z = Math.sin(t * (1.2 + 2 * wind) + i * 2) * (0.02 + 0.1 * wind) + 0.08 * wind));

/* ------------------------------ đồng cỏ ------------------------------ */

function buildMeadow(): Place {
  const root = new THREE.Group();
  const MAT = {
    hillA: clay(0x7fd08a, { roughness: 0.9, clearcoat: 0 }),
    hillB: clay(0x6cc49a, { roughness: 0.9, clearcoat: 0 }),
    trunk: clay(0xb57a4a),
    leaf: clay(0x4fbf6b, { roughness: 0.8 }),
    leaf2: clay(0x7bd66a, { roughness: 0.8 }),
    stem: clay(0x56b85f),
    heart: clay(0xffc93c),
    path: clay(0xffe2a6, { roughness: 0.95, clearcoat: 0 }),
  };
  const footprint = roundedRect(-W, W, -D, D, R);
  mesh(slab(footprint, 0, 0.75, 0.12), SOIL(), root);
  mesh(slab(footprint, GRASS_Y, 0.36, 0.1), GRASS(), root);
  // hai quả đồi thoải phía sau
  for (const [x, z, sx, sy, sz, mat] of [
    [-2.5, -1.9, 2.5, 0.95, 1.2, MAT.hillA],
    [2.3, -2.1, 2.9, 1.3, 1.1, MAT.hillB],
  ] as const) {
    const hill = mesh(new THREE.SphereGeometry(1, 36, 20, 0, Math.PI * 2, 0, Math.PI / 2), mat, root);
    hill.position.set(x, GRASS_Y - 0.02, z);
    hill.scale.set(sx, sy, sz);
  }
  // lối mòn uốn lượn
  const pathCurve = new THREE.CatmullRomCurve3([V(-4.4, 0, 2.3), V(-2.6, 0, 1.3), V(-0.6, 0, 1.9), V(1.2, 0, 1.0), V(3.2, 0, 1.5), V(4.6, 0, 0.6)]);
  const path = mesh(new THREE.TubeGeometry(pathCurve, 50, 0.24, 8, false), MAT.path, root, false);
  path.scale.y = 0.1;
  path.position.y = GRASS_Y + 0.01;
  path.receiveShadow = true;

  const trees = [
    tree(root, -3.7, GRASS_Y, 0.4, 1.25, MAT.leaf, MAT.trunk),
    tree(root, 4.0, GRASS_Y, -0.4, 1.1, MAT.leaf2, MAT.trunk),
    tree(root, -1.4, GRASS_Y, -1.0, 0.95, MAT.leaf2, MAT.trunk),
    tree(root, 0.9, GRASS_Y, -1.5, 0.8, MAT.leaf, MAT.trunk),
  ];
  const colors = [0xff8fb1, 0xffffff, 0xffa94d, 0x9775fa, 0xff5d7a];
  const flowers = Array.from({ length: 11 }, (_, i) =>
    flowerAt(root, 2.2 + hash(i, 1) * 2.2, GRASS_Y, 1.5 + hash(i, 2) * 1.1, colors[i % colors.length]!, MAT.stem, MAT.heart),
  );
  for (let i = 0; i < 4; i++) flowers.push(flowerAt(root, -4.2 + hash(i, 3) * 1.6, GRASS_Y, 1.3 + hash(i, 4) * 1.2, colors[(i + 2) % colors.length]!, MAT.stem, MAT.heart));

  const anchors: PlaceAnchors = {
    sun: V(-3.5, 5.0, -1.4),
    cloud: V(1.2, 4.55, -0.4),
    ground: V(1.2, GRASS_Y, 0.0),
    center: V(-1.1, GRASS_Y, 2.1),
    rainbow: V(0.2, GRASS_Y, -2.5),
    moon: V(3.5, 5.0, -1.4),
  };
  const targets: Record<string, TargetSpot> = {
    sun: { pos: anchors.sun.clone(), r: 1.0 },
    cloud: { pos: anchors.cloud.clone(), r: 1.5 },
    rain: { pos: anchors.cloud.clone().lerp(anchors.ground, 0.62), r: 0.9 },
    snow: { pos: anchors.cloud.clone().lerp(anchors.ground, 0.62), r: 0.9 },
    rainbow: { pos: V(0.2, GRASS_Y + 2.4, -2.5), r: 1.0 },
    moon: { pos: anchors.moon!.clone(), r: 0.9 },
    flower: { pos: V(3.3, GRASS_Y + 0.35, 2.0), r: 0.8 },
    tree: { pos: V(-3.7, GRASS_Y + 1.1, 0.4), r: 0.75 },
  };
  return {
    root,
    anchors,
    targets,
    update(t, _dt, lv: Levels) {
      const wind = lv.wind ?? 0;
      sway(trees, t, wind);
      sway(flowers, t * 1.6, wind * 1.5);
    },
  };
}

/* ------------------------------ vườn (luống đất cắt ngang) ------------------------------ */

function buildGarden(): Place {
  const root = new THREE.Group();
  const TOP = 0.13;
  const FRONT = D;
  const MAT = {
    top: clay(0x9c6b43, { roughness: 0.95, clearcoat: 0 }),
    mid: clay(0x8a5a36, { roughness: 0.95, clearcoat: 0 }),
    deep: clay(0x6f4628, { roughness: 0.95, clearcoat: 0 }),
    stone: clay(0xc9c2b8, { roughness: 0.8 }),
    wood: clay(0xe9c79a),
    leaf: clay(0x6fd06b, { roughness: 0.8 }),
    worm: clay(0xff9db0, { roughness: 0.5 }),
    trunk: clay(0xb57a4a),
  };
  const footprint = roundedRect(-W, W, -D, D, R);
  // khối đất dày: ba lớp đất thấy rõ ở mặt cắt phía trước
  mesh(slab(footprint, -1.25, 0.95, 0.1), MAT.deep, root);
  mesh(slab(footprint, -0.45, 0.8, 0), MAT.mid, root);
  mesh(slab(footprint, 0, 0.45, 0), MAT.top, root);
  mesh(slab(footprint, TOP, 0.13, 0.06), GRASS(), root);
  // ô đất đã xới quanh chỗ trồng
  mesh(slab(roundedRect(-1.7, 1.7, 1.0, FRONT + 0.02, 0.5), TOP + 0.03, 0.1, 0.03), MAT.top, root);
  // sỏi và giun trong đất (ở mặt cắt)
  for (let i = 0; i < 9; i++) {
    const st = mesh(new THREE.SphereGeometry(0.1 + hash(i, 1) * 0.1, 12, 10), MAT.stone, root, false);
    st.position.set(-4 + hash(i, 2) * 8, -0.3 - hash(i, 3) * 1.6, FRONT + 0.03);
    st.scale.z = 0.4;
  }
  const worm = mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 20, Math.PI * 1.2), MAT.worm, root, false);
  worm.position.set(2.6, -0.95, FRONT + 0.05);
  // hàng rào phía sau và vài luống rau
  for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(0.16, 0.8, 0.08), MAT.wood, root).position.set(-4 + i, TOP + 0.4, -2.5);
  for (const y of [0.3, 0.62]) mesh(new THREE.BoxGeometry(8.6, 0.09, 0.06), MAT.wood, root).position.set(0, TOP + y, -2.56);
  const sprouts: THREE.Object3D[] = [];
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Group();
    g.position.set(-3.6 + (i % 5) * 0.55, TOP, -1.3 + Math.floor(i / 5) * 0.7);
    root.add(g);
    for (const s of [-1, 1]) {
      const l = mesh(new THREE.SphereGeometry(0.13, 10, 8), MAT.leaf, g);
      l.position.set(s * 0.09, 0.12, 0);
      l.scale.set(1, 0.45, 0.7);
      l.rotation.z = s * -0.6;
    }
    sprouts.push(g);
  }
  const trees = [tree(root, 3.9, TOP, -1.6, 1.3, MAT.leaf, MAT.trunk)];

  const plant = V(0, TOP + 0.03, FRONT + 0.04);
  const anchors: PlaceAnchors = {
    sun: V(-3.5, 4.9, -1.4),
    cloud: V(0.5, 4.5, 1.2),
    ground: V(0.5, TOP + 0.04, 2.0),
    center: V(-3.1, TOP, 1.9),
    rainbow: V(0.2, TOP, -2.4),
    moon: V(3.5, 4.9, -1.4),
    plant,
  };
  const targets: Record<string, TargetSpot> = {
    sun: { pos: anchors.sun.clone(), r: 1.0 },
    cloud: { pos: anchors.cloud.clone(), r: 1.5 },
    rain: { pos: V(1.7, 2.7, 1.6), r: 0.8 },
    snow: { pos: V(1.7, 2.7, 1.6), r: 0.8 },
    rainbow: { pos: V(0.2, TOP + 2.4, -2.4), r: 1.0 },
    moon: { pos: anchors.moon!.clone(), r: 0.9 },
    seed: { pos: V(0, plant.y - 0.5, FRONT + 0.1), r: 0.55 },
    root: { pos: V(0, plant.y - 1.0, FRONT + 0.1), r: 0.6 },
    plant: { pos: V(-0.1, plant.y + 0.75, FRONT), r: 0.6 },
    flower: { pos: V(0, plant.y + 2.1, FRONT), r: 0.5 },
    fruit: { pos: V(0.4, plant.y + 1.35, FRONT + 0.1), r: 0.45 },
  };
  return {
    root,
    anchors,
    targets,
    // nhìn thấp xuống để phần dưới đất (hạt, rễ) nằm phía trên hàng thẻ bước
    look: V(0, 0.55, 0.6),
    zoom: 1.1,
    update(t, _dt, lv: Levels) {
      sway(trees, t, lv.wind ?? 0);
      sway(sprouts, t * 1.5, (lv.wind ?? 0) * 1.4);
      worm.rotation.z = Math.sin(t * 1.3) * 0.35;
    },
  };
}

/* ------------------------------ ao (cắt ngang, thấy dưới nước) ------------------------------ */

function buildPond(): Place {
  const root = new THREE.Group();
  const SURFACE = 0.2;
  const FLOOR = -1.5;
  const MAT = {
    bed: clay(0xcdb38a, { roughness: 0.95, clearcoat: 0 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x57bdf2, roughness: 0.15, transparent: true, opacity: 0.34, depthWrite: false, clearcoat: 1 }),
    stone: clay(0xb9c0c9, { roughness: 0.8 }),
    weed: clay(0x3fae6a, { roughness: 0.7 }),
    pad: clay(0x53c36e, { roughness: 0.6 }),
    bloom: clay(0xff8fb1),
    reed: clay(0x7fbf5a),
    cattail: clay(0x8a5a36),
    fish: clay(0xffa94d, { roughness: 0.4 }),
    trunk: clay(0xb57a4a),
    leaf: clay(0x4fbf6b, { roughness: 0.8 }),
  };
  const footprint = roundedRect(-W, W, -D, D, R);
  // đáy ao (toàn bộ sa bàn), bờ sau và bờ phải cao lên, phần còn lại là nước nhìn xuyên được
  mesh(slab(footprint, FLOOR, 0.5, 0.1), MAT.bed, root);
  const bankBack = roundedRect(-W, W, -D, -1.1, 0.7);
  const bankRight = roundedRect(2.5, W, -1.8, D, 0.7);
  for (const shape of [bankBack, bankRight]) {
    mesh(slab(shape, GRASS_Y - 0.1, GRASS_Y - 0.1 - FLOOR, 0), SOIL(), root);
    mesh(slab(shape, GRASS_Y, 0.12, 0.05), GRASS(), root);
  }
  const water = mesh(slab(roundedRect(-W + 0.02, 2.6, -1.2, D - 0.02, 0.85), SURFACE, SURFACE - FLOOR, 0), MAT.water, root, false);
  water.renderOrder = 2;

  for (let i = 0; i < 8; i++) {
    const st = mesh(new THREE.SphereGeometry(0.16 + hash(i, 1) * 0.16, 14, 10), MAT.stone, root);
    st.position.set(-4.2 + hash(i, 2) * 6.2, FLOOR + 0.08, -0.6 + hash(i, 3) * 3.2);
    st.scale.y = 0.6;
  }
  const weeds: THREE.Mesh[] = [];
  const weedGeo = new THREE.CapsuleGeometry(0.06, 0.8, 4, 8);
  weedGeo.translate(0, 0.45, 0);
  for (let i = 0; i < 7; i++) {
    const w = mesh(weedGeo, MAT.weed, root, false);
    w.position.set(-4 + hash(i, 4) * 5.8, FLOOR, 0.2 + hash(i, 5) * 2.4);
    w.scale.y = 0.7 + hash(i, 6) * 0.7;
    weeds.push(w);
  }
  const pads: THREE.Group[] = [];
  for (const [x, z, s, bloom] of [
    [0.6, 1.9, 1, true],
    [-0.6, 2.4, 0.75, false],
    [1.4, 0.4, 0.85, true],
  ] as const) {
    const g = new THREE.Group();
    g.position.set(x, SURFACE + 0.02, z);
    g.scale.setScalar(s);
    root.add(g);
    mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 24), MAT.pad, g, false);
    if (bloom) mesh(new THREE.SphereGeometry(0.13, 12, 10), MAT.bloom, g, false).position.set(0.1, 0.1, 0);
    pads.push(g);
  }
  const reeds: THREE.Group[] = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    g.position.set(-4.3 + i * 0.5 + hash(i, 7) * 0.2, GRASS_Y, -1.5 - hash(i, 8) * 0.5);
    root.add(g);
    const h = 0.9 + hash(i, 9) * 0.6;
    mesh(new THREE.CylinderGeometry(0.025, 0.03, h, 6), MAT.reed, g, false).position.y = h / 2;
    mesh(new THREE.CapsuleGeometry(0.06, 0.22, 4, 8), MAT.cattail, g, false).position.y = h;
    reeds.push(g);
  }
  const trees = [tree(root, 4.1, GRASS_Y, -1.0, 1.2, MAT.leaf, MAT.trunk)];
  // hai chú cá nhỏ bơi qua lại cho ao có sự sống
  const fishes = [0, 1].map((i) => {
    const g = new THREE.Group();
    root.add(g);
    const body = mesh(new THREE.SphereGeometry(0.2, 16, 12), MAT.fish, g, false);
    body.scale.set(1.5, 0.8, 0.5);
    const tail = mesh(new THREE.ConeGeometry(0.16, 0.26, 4), MAT.fish, g, false);
    tail.rotation.z = -Math.PI / 2;
    tail.position.x = -0.38;
    tail.scale.z = 0.3;
    g.userData.i = i;
    return g;
  });

  const anchors: PlaceAnchors = {
    sun: V(-3.5, 5.0, -1.6),
    cloud: V(-1.0, 4.55, 0.4),
    ground: V(-1.0, SURFACE, 0.9),
    center: V(3.8, GRASS_Y, 1.3),
    water: V(-1.2, SURFACE, 1.0),
    waterSpread: [3.4, 2.4],
    floor: V(-1.2, FLOOR + 0.1, 1.6),
    rainbow: V(0.2, GRASS_Y, -2.4),
    moon: V(3.5, 5.0, -1.6),
  };
  const targets: Record<string, TargetSpot> = {
    sun: { pos: anchors.sun.clone(), r: 1.0 },
    steam: { pos: anchors.water!.clone().lerp(anchors.cloud, 0.42), r: 0.95 },
    cloud: { pos: anchors.cloud.clone(), r: 1.5 },
    rain: { pos: anchors.cloud.clone().lerp(anchors.ground, 0.62), r: 0.9 },
    snow: { pos: anchors.cloud.clone().lerp(anchors.ground, 0.62), r: 0.9 },
    rainbow: { pos: V(0.2, GRASS_Y + 2.4, -2.4), r: 1.0 },
    moon: { pos: anchors.moon!.clone(), r: 0.9 },
    water: { pos: V(-3.0, SURFACE - 0.5, 2.6), r: 0.9 },
    lily: { pos: V(0.6, SURFACE + 0.15, 1.9), r: 0.6 },
  };
  return {
    root,
    anchors,
    targets,
    // nhìn thấp xuống để phần dưới nước nằm phía trên hàng thẻ bước
    look: V(0, 0.7, 0.4),
    zoom: 1.08,
    update(t, _dt, lv: Levels) {
      const wind = lv.wind ?? 0;
      sway(trees, t, wind);
      sway(reeds, t * 1.3, 0.3 + wind);
      weeds.forEach((w, i) => (w.rotation.z = Math.sin(t * 1.1 + i * 1.7) * 0.18));
      pads.forEach((g, i) => (g.position.y = SURFACE + 0.02 + Math.sin(t * 1.4 + i * 2) * 0.015));
      fishes.forEach((g) => {
        const i = g.userData.i as number;
        const ph = t * (0.35 + i * 0.12) + i * 2.4;
        g.position.set(-1.6 + Math.sin(ph) * 2.6, -0.75 - i * 0.35 + Math.sin(ph * 2.3) * 0.08, 0.3 + i * 1.3);
        g.scale.x = Math.cos(ph) >= 0 ? 1 : -1;
        g.rotation.y = Math.sin(t * 6 + i) * 0.15;
      });
    },
  };
}

/* ------------------------------ không gian ------------------------------ */

function buildSpace(): Place {
  const root = new THREE.Group();
  const SUN = V(0, 2.1, 0);
  const ORBIT = 3.5;
  // Mặt Trời tự phát sáng và là nguồn sáng duy nhất: nửa Trái Đất quay về phía nó là ban ngày
  const sun = new THREE.Group();
  sun.position.copy(SUN);
  root.add(sun);
  mesh(new THREE.SphereGeometry(1.0, 48, 32), new THREE.MeshBasicMaterial({ color: 0xffc93c }), sun, false);
  const halo = new THREE.MeshBasicMaterial({ color: 0xffa94d, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
  const haloMesh = mesh(new THREE.SphereGeometry(1.35, 32, 20), halo, sun, false);
  const dark = new THREE.MeshBasicMaterial({ color: 0x7a4a12 });
  for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.08, 12, 10), dark, sun, false).position.set(s * 0.3, 0.15, 0.94);
  const smile = mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 20, Math.PI), dark, sun, false);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.1, 0.95);
  root.add(new THREE.PointLight(0xfff3dc, 3.4, 0, 0).translateX(SUN.x).translateY(SUN.y));

  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 });
  const ring = mesh(new THREE.TorusGeometry(ORBIT, 0.02, 6, 96), ringMat, root, false);
  ring.rotation.x = Math.PI / 2;
  ring.position.copy(SUN);

  const earthHub = new THREE.Group(); // di chuyển trên quỹ đạo
  root.add(earthHub);
  const tilt = new THREE.Group(); // trục nghiêng
  tilt.rotation.z = 0.41;
  earthHub.add(tilt);
  const earth = new THREE.Group(); // tự quay
  tilt.add(earth);
  mesh(new THREE.SphereGeometry(0.55, 40, 28), clay(0x3f8fe8, { roughness: 0.55 }), earth, false);
  const land = clay(0x69c46a, { roughness: 0.8 });
  for (let i = 0; i < 7; i++) {
    const v = new THREE.Vector3().setFromSphericalCoords(0.5, 0.6 + hash(i, 1) * 1.9, hash(i, 2) * Math.PI * 2);
    const b = mesh(new THREE.SphereGeometry(0.17 + hash(i, 3) * 0.12, 14, 10), land, earth, false);
    b.position.copy(v);
    b.lookAt(v.clone().multiplyScalar(2));
    b.scale.z = 0.35;
  }
  const ice = clay(0xffffff);
  for (const s of [-1, 1]) {
    const cap = mesh(new THREE.SphereGeometry(0.2, 14, 10), ice, earth, false);
    cap.position.y = s * 0.47;
    cap.scale.y = 0.4;
  }
  // chấm đỏ "nhà của bé": khi Trái Đất quay, bé thấy nó đi từ ngày sang đêm
  mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshBasicMaterial({ color: 0xff3b5c }), earth, false).position.set(0.5, 0.2, 0.15);
  mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }), tilt, false);

  const moonRing = mesh(new THREE.TorusGeometry(1.05, 0.012, 6, 48), ringMat, earthHub, false);
  moonRing.rotation.x = Math.PI / 2;
  const moon = mesh(new THREE.SphereGeometry(0.17, 24, 16), clay(0xd9dde6, { roughness: 0.9 }), earthHub, false);

  const STARS = 80;
  const stars = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), STARS);
  stars.frustumCulled = false;
  root.add(stars);
  const dummy = new THREE.Object3D();

  const earthPos = V(0, 0, 0);
  const moonPos = V(0, 0, 0);
  const anchors: PlaceAnchors = {
    sun: SUN.clone(),
    cloud: V(0, 4.6, 0),
    ground: V(0, 0.2, 0),
    center: V(-3.6, 0.3, 2.6),
  };
  const targets: Record<string, TargetSpot> = {
    sun: { pos: SUN.clone(), r: 1.15 },
    earth: { pos: earthPos, r: 0.8 },
    moon: { pos: moonPos, r: 0.5 },
  };
  let theta = 0.55; // vị trí Trái Đất trên quỹ đạo (bắt đầu ở phía trước, bên phải)
  let phi = 0.9;
  let spinV = 0.25;
  let orbitV = 0;
  let moonV = 0;
  const speed = (lv: number | undefined, idle: number, settled: number, active: number) => (lv === 1 ? active : lv ? settled : idle);
  return {
    root,
    anchors,
    targets,
    look: V(0, 1.75, 0),
    zoom: 0.8,
    space: true,
    update(t, dt, lv: Levels) {
      spinV = approach(spinV, speed(lv.earth_spin, 0.25, 0.8, 2.4), dt, 2);
      orbitV = approach(orbitV, speed(lv.earth_orbit, 0, 0.16, 0.5), dt, 2);
      moonV = approach(moonV, speed(lv.moon_orbit, 0, 0.5, 1.7), dt, 2);
      theta += orbitV * dt;
      phi += moonV * dt;
      earth.rotation.y += spinV * dt;
      earthPos.set(SUN.x + Math.sin(theta) * ORBIT, SUN.y, SUN.z + Math.cos(theta) * ORBIT);
      earthHub.position.copy(earthPos);
      moon.position.set(Math.sin(phi) * 1.05, 0, Math.cos(phi) * 1.05);
      moonPos.copy(earthPos).add(moon.position);
      haloMesh.scale.setScalar(1 + 0.05 * Math.sin(t * 2));
      for (let i = 0; i < STARS; i++) {
        dummy.position.set(-9 + hash(i, 1) * 18, -2 + hash(i, 2) * 9, -7 + hash(i, 3) * 3);
        dummy.scale.setScalar((0.6 + hash(i, 4) * 1.4) * (0.75 + 0.25 * Math.sin(t * 2.2 + i)));
        dummy.updateMatrix();
        stars.setMatrixAt(i, dummy.matrix);
      }
      stars.instanceMatrix.needsUpdate = true;
    },
  };
}

export const PLACE_BUILDERS: Record<DioramaPlace, () => Place> = {
  coast: buildCoast,
  meadow: buildMeadow,
  garden: buildGarden,
  pond: buildPond,
  space: buildSpace,
};
