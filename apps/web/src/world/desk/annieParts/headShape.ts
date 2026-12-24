/** Đầu và tóc của Annie. Gốc toạ độ ở tâm hộp sọ, mặt nhìn về +z; bán kính đầu khoảng 1. */
import * as THREE from "three";
import { capsule, clamp, ellipsoid, gradient, len3, meshField, mix, radialMesh, rayRadius, smax, smin, smooth, type Field } from "./sdf";
import { COLORS, mirrorX, paint, puffyStar, weld } from "./toy";

/** Sọ tròn, má phúng phính, cằm nhỏ, mũi liền vào mặt. */
export const headField: Field = (x, y, z) => {
  let d = ellipsoid(x, y - 0.1, z + 0.03, 0.99, 0.91, 0.93);
  const cheeks = smin(ellipsoid(x - 0.37, y + 0.3, z - 0.2, 0.61, 0.5, 0.66), ellipsoid(x + 0.37, y + 0.3, z - 0.2, 0.61, 0.5, 0.66), 0.4);
  d = smin(d, cheeks, 0.34);
  d = smin(d, ellipsoid(x, y + 0.5, z - 0.34, 0.46, 0.36, 0.46), 0.3);
  return smin(d, ellipsoid(x, y + 0.2, z - 0.905, 0.078, 0.06, 0.066), 0.06);
};

// ---------------------------------------------------------------- tóc
/** Đỉnh xoáy: các lọn toả ra từ đây (hơi lệch về bên có kẹp sao). */
const WHORL = new THREE.Vector3(0.24, 0.86, 0.3).normalize();
const W_FRONT = new THREE.Vector3(0, 0, 1).addScaledVector(WHORL, -WHORL.z).normalize();
const W_SIDE = new THREE.Vector3().crossVectors(WHORL, W_FRONT);
/** Góc các rãnh giữa hai lọn (độ), không đều để tóc không thành quả bí. 0 = giữa trán. */
const GROOVES = [-164, -128, -97, -70, -41, 4, 37, 63, 92, 126, 160].map((d) => (d * Math.PI) / 180);
const TAU = Math.PI * 2;

/** Bề rộng rãnh giữa hai lọn, tính theo cung: đủ rộng để lưới bắt được trọn, không thành răng cưa. */
const GROOVE_W = 0.2;
/** 0 ngay rãnh, 1 giữa lọn; và số thứ tự lọn. */
function lock(x: number, y: number, z: number): { puff: number; id: number; spread: number } {
  const px = x, py = y - 0.1, pz = z + 0.1;
  const l = len3(px, py, pz) || 1;
  const up = (px * WHORL.x + py * WHORL.y + pz * WHORL.z) / l;
  const f = (px * W_FRONT.x + py * W_FRONT.y + pz * W_FRONT.z) / l;
  const s = (px * W_SIDE.x + py * W_SIDE.y + pz * W_SIDE.z) / l;
  const theta = Math.acos(clamp(up, -1, 1));
  let phi = Math.atan2(s, f);
  // lọn uốn nhẹ ra sau khi đi xuống
  phi += 0.16 * Math.sin(phi) * theta;
  if (phi > Math.PI) phi -= TAU;
  if (phi < -Math.PI) phi += TAU;
  let i = GROOVES.findIndex((g) => g > phi);
  const n = GROOVES.length;
  if (i < 0) i = 0;
  const b = GROOVES[i]! + (phi > GROOVES[n - 1]! ? TAU : 0);
  const a = i === 0 ? GROOVES[n - 1]! - (phi > GROOVES[n - 1]! ? 0 : TAU) : GROOVES[i - 1]!;
  const arc = Math.sin(Math.min(theta, 1.75)) / GROOVE_W;
  const da = (phi - a) * arc, db = (b - phi) * arc;
  const t = (phi - a) / (b - a);
  const puff = (1 - Math.exp(-da * da) - Math.exp(-db * db)) * 0.72 + 1.12 * t * (1 - t);
  return { puff: Math.max(0, puff), id: i, spread: smooth(0.2, 0.85, theta) };
}

/** Đường chân mái: MỘT đường cong liền, cao nhất ở ngôi rẽ x = 0,27 rồi rủ xuống hai thái dương. */
const PART = 0.27;
const fringe = (x: number) => {
  const u = x - PART;
  const v = Math.sqrt(u * u + 0.02);
  return u < 0 ? 0.59 - 0.36 * Math.pow(v, 1.6) : 0.59 - 1.1 * Math.pow(v, 1.7) + 0.0239;
};

export const BUN = { x: 0.885, y: 1.235, z: -0.1, r: 0.355 } as const;
const BUN_AXIS = new THREE.Vector3(BUN.x, BUN.y - 0.1, BUN.z + 0.1).normalize();
/** Chỗ tóc thắt lại để buộc dây, tính lùi từ tâm búi vào đầu. */
const TIE = 0.215;
const TIE_R = 0.292;
/** Tóc chụm dần lên chỗ buộc: loe ở chân nên chảy liền vào đầu. */
const stem: Field = (ax, y, z) =>
  capsule(ax, y, z, [BUN.x - BUN_AXIS.x * 0.55, BUN.y - BUN_AXIS.y * 0.55, BUN.z - BUN_AXIS.z * 0.55], [BUN.x, BUN.y, BUN.z], 0.3, 0.2);

/** Búi cuộn như ổ bánh quế: một rãnh xoắn ốc mềm quay ra phía trước. */
const COIL = 4.6;
const COIL_AXIS = new THREE.Vector3(0.3, 0.42, 0.86).normalize();
const COIL_E1 = new THREE.Vector3(1, 0, 0).addScaledVector(COIL_AXIS, -COIL_AXIS.x).normalize();
const COIL_E2 = new THREE.Vector3().crossVectors(COIL_AXIS, COIL_E1);
function coil(x: number, y: number, z: number): number {
  const r = len3(x, y, z) || 1;
  const th = Math.acos(clamp((x * COIL_AXIS.x + y * COIL_AXIS.y + z * COIL_AXIS.z) / r, -1, 1));
  const a = Math.atan2(x * COIL_E2.x + y * COIL_E2.y + z * COIL_E2.z, x * COIL_E1.x + y * COIL_E1.y + z * COIL_E1.z) - th * COIL;
  const off = Math.atan2(Math.sin(a), Math.cos(a)) / Math.hypot(COIL, 1 / Math.max(0.12, Math.sin(th))) / 0.2;
  return Math.exp(-off * off) * smooth(0.4, 0.95, th) * smooth(2.7, 2.0, th);
}
const bunField: Field = (x, y, z) => ellipsoid(x, y, z, BUN.r, BUN.r * 0.97, BUN.r * 0.97) + 0.03 * coil(x, y, z);

export const hairField: Field = (x, y, z) => {
  const ax = Math.abs(x);
  const k = lock(x, y, z);
  // khối ngoài: chỏm tròn + thân bob hơi xoè rồi cụp vào
  let d = ellipsoid(x, y - 0.12, z + 0.06, 1.18, 1.09, 1.18);
  d = smin(d, ellipsoid(x, y + 0.24, z + 0.1, 1.27, 0.98, 1.13), 0.3);
  const front = smooth(0.1, 0.6, z);
  const line = fringe(x);
  const depth = -d;
  // khoét khuôn mặt. Càng vào sâu khoét càng rộng (hàm ếch), nên mép tóc luôn là đường bo
  // của chính lọn tóc chứ không phải vệt cắt giữa tóc và trán.
  const deep = smooth(0, 0.22, depth);
  const side = mix(0.68, 0.81, smooth(-0.85, 0.05, y)) + 0.03 * deep;
  let win = smax((y - line + 0.055 - 0.05 * deep) * 0.85, ax - side, 0.24);
  win = smax(win, -0.15 - z, 0.14);
  // rãnh giữa các lọn, nông dần khi tới mép để viền mặt là một nét liền
  d -= 0.066 * (k.puff - 0.7) * k.spread * mix(0.6 - 0.6 * front, 1, smooth(0.04, 0.42, win));
  // mái mỏng dần về phía chân tóc, ôm trán chứ không chìa ra như vành mũ
  d += 0.035 * front * smooth(0.45, 0, y - line);
  // hai bên má bo rộng hơn mái: mép hẹp hơn ô lưới là đường viền gợn ngay
  d = smax(d, -win, mix(0.5, 0.38, smooth(-0.15, 0.4, y)));
  // gấu tóc: lọn trước dài hơn, ôm má
  const bottom = mix(-0.8, -0.93, smooth(-0.2, 0.45, z)) + 0.11 * (1 - Math.min(1, k.puff));
  d = smax(d, bottom - y, 0.17);
  // chừa chỗ cho cổ
  d = smax(d, 0.5 - len3(x, z - 0.05, Math.max(0, y + 1.0)), 0.12);
  return smin(d, stem(ax, y, z), 0.24);
};


/** Phần tóc lún trong đầu thì bỏ. */
const hidden: Field = (x, y, z) => headField(x, y, z) + 0.035;

export function headGeometry(): THREE.BufferGeometry {
  // dày lưới ở mũi và miệng, thưa dần ra sau gáy (đã có tóc che)
  const g = radialMesh(headField, { pole: new THREE.Vector3(0, -0.2, 0.96), seg: 52, rings: 30, end: 2.3, crowd: 1.45 });
  const skin = new THREE.Color(COLORS.skin), warm = new THREE.Color(0xf2a585);
  // dưới cằm và sát chân tóc ấm, sẫm hơn một chút (AO giả)
  return paint(g, (p) => skin.clone().lerp(warm, 0.55 * smooth(-0.55, -0.85, p.y) + 0.22 * smooth(0.25, 0.6, p.y) + 0.5 * smooth(0.1, 0.04, Math.hypot(p.x, p.y + 0.2)) * smooth(0.8, 0.9, p.z)), { rough: 0.56, rim: 0.34 });
}

export function hairGeometry(): THREE.BufferGeometry {
  const g = meshField(hairField, { min: [-1.4, -1.08, -1.36], max: [1.4, 1.7, 1.28], cell: 0.057, hidden, normalEps: 0.036 });
  const dark = new THREE.Color(COLORS.hair), light = new THREE.Color(COLORS.hairLight), deep = new THREE.Color(0x3d2015);
  const tone = (y: number) => dark.clone().lerp(light, clamp(0.5 * smooth(-0.6, 0.9, y) + 0.1));
  const look = { rough: 0.4, rim: 0.42 };
  // gầm mái và mặt trong lọn tóc: gần da thì tối, không bắt viền sáng
  const shade = (p: THREE.Vector3) => 0.95 * smooth(0.15, 0.05, headField(p.x, p.y, p.z));
  const hair = paint(g, (p) => {
    const k = lock(p.x, p.y, p.z);
    const crease = (1 - smooth(0.05, 0.85, k.puff)) * k.spread;
    const gather = smooth(0.09, 0, stem(Math.abs(p.x), p.y, p.z));
    return tone(p.y).lerp(deep, clamp(0.5 * crease + 0.4 * gather + shade(p)));
  }, look, (p) => ({ rim: look.rim * (1 - shade(p)) }));

  const parts = [hair];
  const bunMesh = radialMesh(bunField, { pole: COIL_AXIS, seg: 36, rings: 22, from: 0.6 });
  for (const s of [-1, 1]) {
    const axis = new THREE.Vector3(s * BUN_AXIS.x, BUN_AXIS.y, BUN_AXIS.z);
    const at = new THREE.Vector3(s * BUN.x, BUN.y, BUN.z);
    const bun = bunMesh.clone();
    if (s < 0) mirrorX(bun);
    paint(bun, (p) => tone(1.05 + p.y).lerp(deep, 0.5 * coil(s * p.x, p.y, p.z)), look);
    parts.push(bun.translate(at.x, at.y, at.z));
    const tie = new THREE.TorusGeometry(TIE_R, 0.058, 9, 32);
    tie.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis));
    at.addScaledVector(axis, -TIE);
    parts.push(paint(tie.translate(at.x, at.y, at.z), COLORS.coral, { rough: 0.4 }));
  }
  bunMesh.dispose();
  parts.push(clip());
  return weld(parts);
}

/** Kẹp sao nằm úp theo mặt tóc, bên phải ngôi rẽ. */
function clip(): THREE.BufferGeometry {
  const p = new THREE.Vector3(0.7, 0.6, 1.4);
  while (p.z > 0 && hairField(p.x, p.y, p.z) > 0) p.z -= 0.004;
  const n = gradient(hairField, p.x, p.y, p.z, new THREE.Vector3(), 0.12).normalize();
  const g = puffyStar(0.235, 0.1);
  g.rotateZ(-0.2);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n));
  g.translate(p.x - n.x * 0.012, p.y - n.y * 0.012, p.z - n.z * 0.012);
  return paint(g, COLORS.mustard, { rough: 0.3 });
}

/** Mũ bảo hiểm có hai ụ cho búi tóc, viền kem. */
export function helmetGeometry(): THREE.BufferGeometry {
  const shell: Field = (x, y, z) => {
    let d = ellipsoid(x, y - 0.14, z + 0.1, 1.27, 1.22, 1.25);
    d = smin(d, Math.hypot(Math.abs(x) - BUN.x, y - BUN.y, z - BUN.z) - (BUN.r + 0.1), 0.16);
    return d;
  };
  // vành thấp dần về sau gáy
  const rimAt = (z: number) => 0.4 + 0.16 * z;
  const dome: Field = (x, y, z) => smax(shell(x, y, z), rimAt(z) + 0.04 - y, 0.05);
  const band: Field = (x, y, z) => Math.hypot(shell(x, y, z) + 0.045, (y - rimAt(z)) * 0.98) - 0.095;
  const box = { min: [-1.5, 0.02, -1.5], max: [1.5, 1.9, 1.4] } as const;
  const a = meshField(dome, { ...box, cell: 0.085 });
  const b = meshField(band, { ...box, cell: 0.06 });
  return weld([paint(a, COLORS.coral, { rough: 0.26 }), paint(b, COLORS.cream, { rough: 0.4 })]);
}

/** Tấm mặt ôm sát da để vẽ mắt, mày, miệng, má; uv = (kinh độ, vĩ độ) tính bằng radian. Mắt phồng nhẹ. */
export const EYE = { x: 0.405, y: -0.045 } as const;
export function faceGeometry(): THREE.BufferGeometry {
  const NX = 46, NY = 30;
  const X = 1.12, Y0 = -0.86, Y1 = 0.66;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const u = mix(-X, X, i / NX), v = mix(Y0, Y1, j / NY);
    const dx = Math.sin(u) * Math.cos(v), dy = Math.sin(v), dz = Math.cos(u) * Math.cos(v);
    const e = Math.hypot((Math.abs(u) - EYE.x) / 0.25, (v - EYE.y) / 0.3);
    const dome = 0.03 * smooth(1, 0, e);
    const r = rayRadius(headField, dx, dy, dz) + 0.007 + dome;
    pos.push(dx * r, dy * r, dz * r);
    uv.push(u, v);
  }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i;
    idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
