/** Thân Annie: áo len liền tay, cổ lọ, váy xếp li, tay mập, chân, giày. Gốc toạ độ ở đế giày, tư thế gốc: tay dang ngang, hơi chếch xuống. */
import * as THREE from "three";
import { capsule, clamp, ellipsoid, len2, len3, meshField, mix, radialMesh, rayRadius, smax, smin, smooth, type Field } from "./sdf";
import { COLORS, mirrorX, paint, puffyStar, turned, weld } from "./toy";

export const SHOULDER = new THREE.Vector3(0.4, 1.8, 0);
export const ARM_DIR = new THREE.Vector3(0.95, -0.3, 0.1).normalize();
/** Từ vai tới cổ tay. */
export const ARM = 0.98;
export const CHEST_Y = 1.3;
export const LEG = { x: 0.27, hip: 0.98, knee: 0.56 } as const;

/** Khớp trong bộ xương gộp. Mỗi tay: nửa vai, 4 đốt theo đường cong, cổ tay. mittL, mittR: riêng bàn tay, thu lại khi nắm cốc. */
export const BONE = { root: 0, chest: 1, skirt: 2, legL: 3, kneeL: 4, legR: 5, kneeR: 6, armL: 7, armR: 13, mittR: 19, mittL: 20 } as const;
export const ARM_JOINTS = 4;
export const BONE_COUNT = 21;

const X = (side: number, v: THREE.Vector3) => new THREE.Vector3(v.x * side, v.y, v.z);
const along = (s: number, side = 1) => X(side, SHOULDER).addScaledVector(X(side, ARM_DIR), s);

const RADIUS: readonly (readonly [number, number])[] = [[1.0, 0.6], [1.16, 0.655], [1.32, 0.672], [1.5, 0.632], [1.68, 0.55], [1.84, 0.44], [1.98, 0.32], [2.12, 0.24]];
function torsoRadius(y: number): number {
  const i = clamp(RADIUS.findIndex((r) => r[0] > y), 1, RADIUS.length - 1);
  const a = RADIUS[i - 1]!, b = RADIUS[i]!;
  return mix(a[1], b[1], clamp((y - a[0]) / (b[0] - a[0])));
}
/** Hồ sơ nội suy thẳng, làm mượt bằng trung bình ba mẫu. */
const softRadius = (y: number) => (torsoRadius(y - 0.07) + torsoRadius(y - 0.035) + torsoRadius(y) + torsoRadius(y + 0.035) + torsoRadius(y + 0.07)) / 5;

const armAxis = (x: number, y: number, z: number) => {
  const qx = Math.abs(x) - SHOULDER.x, qy = y - SHOULDER.y, qz = z - SHOULDER.z;
  const s = qx * ARM_DIR.x + qy * ARM_DIR.y + qz * ARM_DIR.z;
  return { s, r: len3(qx - ARM_DIR.x * s, qy - ARM_DIR.y * s, qz - ARM_DIR.z * s) };
};
const torsoField: Field = (x, y, z) => (len2(x, z / 0.9) - softRadius(y)) * 0.9;
const sleeveField: Field = (x, y, z) => {
  const { s, r } = armAxis(x, y, z);
  const t = clamp(s / ARM);
  // tay áo hơi phồng gần cổ tay
  const R = mix(0.195, 0.148, smooth(0, 0.6, t)) + 0.02 * Math.exp(-(((t - 0.82) / 0.13) ** 2));
  const over = s < 0 ? -s : s > ARM ? s - ARM : 0;
  return len2(r, over) - R;
};
const sweaterField: Field = (x, y, z) => {
  const body = smax(smax(torsoField(x, y, z), 1.1 - y, 0.03), y - 2.08, 0.05);
  return smin(body, sleeveField(x, y, z), 0.09);
};
/** 0 = thân, 1 = tay áo. */
const armness = (p: THREE.Vector3) => {
  const { s, r } = armAxis(p.x, p.y, p.z);
  return smooth(0.03, 0.36, s) * smooth(0.31, 0.21, r);
};

type Weights = [bone: number, weight: number][];
function skin(g: THREE.BufferGeometry, w: (p: THREE.Vector3) => Weights): THREE.BufferGeometry {
  const pos = g.getAttribute("position");
  const si = new Uint16Array(pos.count * 4), sw = new Float32Array(pos.count * 4);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const list = w(p.fromBufferAttribute(pos, i)).filter((e) => e[1] > 1e-3).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = list.reduce((a, e) => a + e[1], 0) || 1;
    list.forEach(([b, k], j) => {
      si[i * 4 + j] = b;
      sw[i * 4 + j] = k / sum;
    });
  }
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  return g;
}

const chestWeights = (y: number): Weights => {
  const k = smooth(1.05, 1.5, y);
  return [[BONE.root, 1 - k], [BONE.chest, k]];
};
/** Trọng số dọc cánh tay: thân → nửa vai → đốt 0..3 → bàn tay, đổi dần nên gập không gãy. */
function armWeights(p: THREE.Vector3): Weights {
  const side = p.x < 0 ? BONE.armL : BONE.armR;
  const { s } = armAxis(p.x, p.y, p.z);
  const a = armness(p);
  if (a <= 0) return chestWeights(p.y);
  const u = clamp(s / ARM) * ARM_JOINTS;
  const i = Math.min(ARM_JOINTS - 1, Math.floor(u)), f = smooth(0, 1, u - i);
  const own: Weights = [[side + 1 + i, 1 - f], [side + 2 + i, f]];
  const half = a < 0.5 ? smooth(0, 0.5, a) : 1 - smooth(0.5, 1, a);
  const chest = a < 0.5 ? 1 - half : 0;
  const arm = 1 - half - chest;
  return [[BONE.chest, chest], [side, half], ...own.map(([b, w]) => [b, w * arm] as Weights[number])];
}

/** Bàn tay mập như găng: lòng bàn tay, bốn ngón chụm, ngón cái. Trục y = từ cổ tay ra. */
const handField: Field = (x, y, z) => {
  const palm = ellipsoid(x, y - 0.14, z, 0.155, 0.175, 0.128);
  const tips = ellipsoid(x + 0.012, y - 0.25, z - 0.014, 0.135, 0.11, 0.105);
  const thumb = capsule(x, y, z, [-0.07, 0.07, 0.03], [-0.19, 0.19, 0.075], 0.062, 0.054);
  const wrist = capsule(x, y, z, [0, -0.06, 0], [0, 0.06, 0], 0.105, 0.105);
  return smin(smin(smin(palm, tips, 0.1), wrist, 0.08), thumb, 0.055);
};

function hands(): THREE.BufferGeometry[] {
  const right = meshField(handField, { min: [-0.32, -0.2, -0.24], max: [0.24, 0.42, 0.28], cell: 0.045 });
  const out: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const g = right.clone();
    if (side < 0) mirrorX(g);
    g.applyMatrix4(wristFrame(side));
    out.push(skin(paint(g, COLORS.skin, { rough: 0.56, rim: 0.34 }), () => [[side < 0 ? BONE.mittL : BONE.mittR, 1]]));
  }
  right.dispose();
  return out;
}

/** Thân cốc chỗ tay nắm: bán kính ngang gốc toạ độ và độ loe theo chiều cao. */
export interface GripShape {
  radius: number;
  slope: number;
  /** Tay cầm: 1 = phía +x (mặc định), -1 = phía -x. Lõi đổi được ngay khi Annie đang cầm. */
  side?: 1 | -1;
}
/** Từ cổ tay tới trục cốc khi nắm. */
export const gripReach = (cup: GripShape) => cup.radius + 0.14;

/**
 * Bàn tay phải đang nắm cốc, nặn theo chính thân cốc nên ôm khít mà không bao giờ lún vào.
 * Hệ trục của cốc: +y về phía miệng, cổ tay ở phía -x, ngón cái vắt ngang mặt trước (+z), bốn ngón vòng ra sau.
 */
export function gripGeometry(cup: GripShape): THREE.BufferGeometry {
  const reach = gripReach(cup);
  /** Ngón cong theo thành cốc từ góc a tới b (radian, 0 = +x, dương = về phía +z); mặt cắt bầu dục. */
  const finger = (x: number, y: number, z: number, a: number, b: number, thick: number, tall: number, lift: number) => {
    const mid = (a + b) / 2, half = Math.abs(b - a) / 2;
    const raw = Math.atan2(z, x) - mid;
    const turn = clamp(Math.atan2(Math.sin(raw), Math.cos(raw)), -half, half);
    const along = b > a ? (turn + half) / (2 * half) : (half - turn) / (2 * half);
    const yy = y - lift * along;
    const R = cup.radius + cup.slope * y + thick * 0.8;
    return len3(x - R * Math.cos(mid + turn), (yy * thick) / tall, z - R * Math.sin(mid + turn)) - thick * mix(1, 0.86, along);
  };
  const field: Field = (x, y, z) => {
    let d = ellipsoid(x + cup.radius + 0.055, y - 0.005, z, 0.105, 0.135, 0.15);
    d = smin(d, finger(x, y - 0.01, z, -Math.PI, -0.75, 0.066, 0.115, 0), 0.07);
    d = smin(d, finger(x, y - 0.035, z, Math.PI, 1.08, 0.06, 0.064, 0.03), 0.06);
    d = smin(d, capsule(x, y, z, [-reach - 0.1, 0, 0], [-reach + 0.07, 0, 0], 0.128, 0.112), 0.09);
    return smax(d, cup.radius + cup.slope * y + 0.003 - len2(x, z), 0.012);
  };
  const g = meshField(field, { min: [-0.56, -0.24, -0.4], max: [0.36, 0.3, 0.4], cell: 0.03 });
  return paint(g, COLORS.skin, { rough: 0.56, rim: 0.34 });
}

/** Hệ trục ở cổ tay: y dọc cánh tay, z gần hướng ra trước. */
function wristFrame(side: number): THREE.Matrix4 {
  const y = X(side, ARM_DIR);
  const z = new THREE.Vector3(0, 0, 1).addScaledVector(y, -y.z).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(along(ARM, side));
}

function cuffs(): THREE.BufferGeometry[] {
  return [-1, 1].map((side) => {
    const g = turned([[0.1, -0.085], [0.165, -0.085], [0.192, -0.045], [0.192, 0.025], [0.165, 0.062], [0.09, 0.06]], 32, 16, 2);
    g.applyMatrix4(wristFrame(side));
    return skin(paint(g, COLORS.cream, { rough: 0.9, knit: 2 }), () => [[(side < 0 ? BONE.armL : BONE.armR) + 1 + ARM_JOINTS, 1]]);
  });
}

const PLEATS = 14;
function skirt(): THREE.BufferGeometry {
  // từ trong gấu váy vòng ra ngoài rồi lên eo
  const g = turned([[0.7, 0.92], [0.86, 0.765], [0.945, 0.705], [0.985, 0.735], [0.95, 0.81], [0.86, 0.94], [0.75, 1.08], [0.63, 1.25]], 84, 0, 2);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  const wave = (a: number) => Math.cos(a * PLEATS + 0.6 * Math.sin(a * 2 + 0.4));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z);
    const k = 1 + 0.052 * wave(a) * smooth(1.2, 0.8, y);
    p.setXYZ(i, x * k, y + 0.014 * Math.sin(a * 3 + 1) * smooth(1.1, 0.7, y), z * k * 0.95);
  }
  g.computeVertexNormals();
  fixSeam(g, 17);
  const base = new THREE.Color(COLORS.mustard), deep = new THREE.Color(0xd98a20);
  paint(g, (q, n) => {
    const a = Math.atan2(q.x, q.z);
    const fold = (0.5 - 0.5 * wave(a)) * smooth(1.2, 0.8, q.y);
    const inner = n.y < -0.25 && Math.hypot(q.x, q.z) < 0.95 ? 0.5 : 0;
    return base.clone().lerp(deep, clamp(0.5 * fold + inner + 0.35 * smooth(1.1, 1.24, q.y)));
  }, { rough: 0.8, rim: 0.26 });
  // vạt trước đi theo đùi khi nhấc chân
  return skin(g, (q) => {
    const low = smooth(1.15, 0.76, q.y);
    const front = smooth(-0.35, 0.85, q.z);
    const L = front * smooth(0.45, -0.45, q.x) * low * 0.45, R = front * smooth(-0.45, 0.45, q.x) * low * 0.45;
    return [[BONE.root, 1 - low], [BONE.skirt, low - L - R], [BONE.legL, L], [BONE.legR, R]];
  });
}
/** Khối tiện có hai cột đỉnh trùng ở mép nối: cho chung pháp tuyến để không thấy đường may. */
function fixSeam(g: THREE.BufferGeometry, rows: number) {
  const n = g.getAttribute("normal") as THREE.BufferAttribute;
  const last = n.count - rows;
  for (let j = 0; j < rows; j++) {
    const v = new THREE.Vector3(n.getX(j) + n.getX(last + j), n.getY(j) + n.getY(last + j), n.getZ(j) + n.getZ(last + j)).normalize();
    n.setXYZ(j, v.x, v.y, v.z);
    n.setXYZ(last + j, v.x, v.y, v.z);
  }
}

const shoeField: Field = (x, y, z) => {
  const toe = ellipsoid(x, y - 0.13, z - 0.2, 0.235, 0.185, 0.235);
  const heel = ellipsoid(x, y - 0.14, z + 0.06, 0.2, 0.19, 0.2);
  const d = smin(toe, heel, 0.14);
  return smax(d, 0.045 - y, 0.03);
};
/** Đế giày: đường viền tròn đều, mép bo, đáy phẳng. */
function soleGeometry(): THREE.BufferGeometry {
  const outline: Field = (x, _y, z) => smin(len2(x, z - 0.2) - 0.232, len2(x, z + 0.06) - 0.2, 0.22);
  const SEG = 44;
  const rings: [number, number][] = [[0.97, 0], [1.05, 0.012], [1.085, 0.045], [1.05, 0.08], [0.95, 0.092]];
  const pos: number[] = [], idx: number[] = [];
  for (const [k, y] of rings) for (let i = 0; i < SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    const r = rayRadius((x, _, z) => outline(x, 0, z + 0.07), Math.sin(a), 0, Math.cos(a), 0.6) * k;
    pos.push(Math.sin(a) * r, y, 0.07 + Math.cos(a) * r);
  }
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < SEG; i++) {
    const a = r * SEG + i, b = r * SEG + ((i + 1) % SEG);
    idx.push(a, b, a + SEG, b, b + SEG, a + SEG);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function legs(): THREE.BufferGeometry[] {
  const shoe = radialMesh(shoeField, { center: [0, 0.14, 0.07], pole: new THREE.Vector3(0, 1, 0), seg: 32, rings: 17, from: 0.6 });
  const sole = soleGeometry();
  const out: THREE.BufferGeometry[] = [];
  for (const side of [-1, 1]) {
    const hip = side < 0 ? BONE.legL : BONE.legR, knee = hip + 1;
    const x = side * LEG.x;
    const bend = (q: THREE.Vector3): Weights => {
      const k = smooth(LEG.knee + 0.11, LEG.knee - 0.11, q.y);
      return [[hip, 1 - k], [knee, k]];
    };
    const rigid = (): Weights => [[knee, 1]];
    const skinC = new THREE.Color(COLORS.skin), shade = new THREE.Color(0xe59a78);
    const leg = turned([[0.13, 0.3], [0.138, 0.45], [0.146, 0.6], [0.155, 0.75], [0.16, 1.0]], 18, 0, 1);
    leg.translate(x, 0, 0);
    out.push(skin(paint(leg, (q) => skinC.clone().lerp(shade, 0.7 * smooth(0.55, 0.8, q.y)), { rough: 0.56 }), bend));
    // tất kem gấp cổ
    const sock = turned([[0.13, 0.2], [0.15, 0.27], [0.152, 0.34], [0.158, 0.375], [0.186, 0.385], [0.194, 0.425], [0.186, 0.465], [0.165, 0.482], [0.132, 0.475]], 24, 18, 2);
    sock.translate(x, 0, 0);
    out.push(skin(paint(sock, COLORS.cream, { rough: 0.9, knit: 2 }), rigid));
    const foot = shoe.clone().rotateY(side * 0.16).translate(x, 0, 0);
    out.push(skin(paint(foot, COLORS.coral, { rough: 0.26 }), rigid));
    const strap = new THREE.TorusGeometry(0.168, 0.034, 8, 28, Math.PI * 1.1);
    strap.rotateZ(-Math.PI * 0.05).scale(1.02, 0.98, 1.1).rotateX(-0.28).translate(0, 0.165, 0.085).rotateY(side * 0.16).translate(x, 0, 0);
    out.push(skin(paint(strap, 0xc23c30, { rough: 0.3 }), rigid));
    const button = new THREE.SphereGeometry(0.036, 12, 8);
    button.scale(0.7, 1, 1).translate(side * 0.19, 0.2, 0.09).rotateY(side * 0.16).translate(x, 0, 0);
    out.push(skin(paint(button, COLORS.mustard, { rough: 0.3 }), rigid));
    const under = sole.clone().rotateY(side * 0.16).translate(x, 0, 0);
    out.push(skin(paint(under, COLORS.sole, { rough: 0.62 }), rigid));
  }
  shoe.dispose();
  sole.dispose();
  return out;
}

export function bodyGeometry(): THREE.BufferGeometry {
  const sweater = meshField(sweaterField, { min: [-1.56, 0.96, -0.74], max: [1.56, 2.2, 0.76], cell: 0.074, normalEps: 0.02 });
  const blue = new THREE.Color(COLORS.blue), deep = new THREE.Color(0x28458f);
  paint(sweater, (p) => {
    // tối nhẹ ở nách và dưới cổ
    const pit = Math.exp(-((Math.abs(p.x) - 0.56) ** 2 + (p.y - 1.42) ** 2 + p.z * p.z) / 0.02);
    return blue.clone().lerp(deep, clamp(0.6 * pit + 0.45 * smooth(1.9, 2.06, p.y)));
  }, { rough: 0.88, knit: 1, rim: 0.3 }, (p) => ({ arm: armness(p) }));

  const hem = turned([[0.6, 1.1], [0.665, 1.105], [0.7, 1.14], [0.703, 1.2], [0.688, 1.245], [0.64, 1.262]], 64, 46, 2);
  hem.scale(1, 1, 0.92);
  const collar = turned([[0.25, 1.97], [0.36, 1.975], [0.415, 2.03], [0.41, 2.1], [0.36, 2.15], [0.28, 2.14], [0.24, 2.08]], 52, 34, 2);
  collar.scale(1, 1, 0.95);
  const neck = turned([[0.25, 1.95], [0.23, 2.1], [0.23, 2.4]], 24, 0, 2);
  const star = puffyStar(0.215, 0.07);
  star.translate(0, 1.58, 0);
  const sp = star.getAttribute("position");
  // uốn ngôi sao ôm theo ngực, không vênh mép
  for (let i = 0; i < sp.count; i++) {
    const r = softRadius(sp.getY(i));
    sp.setZ(i, sp.getZ(i) - 0.012 + 0.9 * Math.sqrt(Math.max(0, r * r - sp.getX(i) ** 2)));
  }
  star.computeVertexNormals();
  const chest = (p: THREE.Vector3) => chestWeights(p.y);
  const top = (): Weights => [[BONE.chest, 1]];
  return weld([
    skin(sweater, armWeights),
    skin(paint(hem, COLORS.blueDark, { rough: 0.9, knit: 2 }), chest),
    skin(paint(collar, COLORS.cream, { rough: 0.9, knit: 2 }), top),
    skin(paint(neck, 0xeeb392, { rough: 0.56 }), top),
    skin(paint(star, COLORS.mustard, { rough: 0.62 }), top),
    skirt(),
    ...cuffs(),
    ...hands(),
    ...legs(),
  ]);
}
