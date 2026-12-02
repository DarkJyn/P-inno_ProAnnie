import * as THREE from "three";

/** Chất liệu "đất sét mềm", cùng công thức với thế giới Annie (apps/web/src/world/annieScene.ts). */
export function clay(color: number, o: THREE.MeshPhysicalMaterialParameters = {}): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.6,
    clearcoat: 0.3,
    clearcoatRoughness: 0.55,
    sheen: 0.5,
    sheenRoughness: 0.5,
    sheenColor: 0xffffff,
    ...o,
  });
}

/** Tiến `cur` về `target` mượt theo thời gian (không phụ thuộc tốc độ khung hình). */
export function approach(cur: number, target: number, dt: number, rate: number): number {
  return cur + (target - cur) * (1 - Math.exp(-rate * dt));
}

/** Số giả ngẫu nhiên ổn định trong [0, 1) theo chỉ số hạt. */
export function hash(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Nảy nhẹ quá đích rồi về 1 (cho thứ "phồng ra" như mây, tấm đứng). */
export const pop = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  const s = 1.70158;
  const u = t - 1;
  return 1 + u * u * ((s + 1) * u + s);
};

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  parent.add(m);
  return m;
}
