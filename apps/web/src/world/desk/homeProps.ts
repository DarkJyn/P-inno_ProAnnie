/**
 * Đồ trên bàn ở màn chính. Mỗi món đứng trên y = 0, mặt trước hướng +z, tối đa ba lệnh vẽ,
 * và có `play(k, t)`: k = 0..1 là mức đang được mời gọi (chỉ một món động đậy mỗi lúc).
 */
import * as THREE from "three";
import { C, Parts, V, arcPts, canvas, cap, clamp, cloudGeo, contact, craft, crayon, glass, lathe, mix, noiseFill, rbox, rng, sculpt, sph, ss, wobble, type Stroke } from "./kit";

export interface DeskItem {
  group: THREE.Group;
  play(k: number, t: number): void;
}

/** Thuỷ tinh lấy màu từ đỉnh (nước đậm dần xuống đáy). */
function tinted(m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  m.vertexColors = true;
  m.envMapIntensity = 1.1;
  return m;
}

export function makeMaterials() {
  return {
    wood: craft({ rough: 0.6, grain: 0.16, freq: 5, rim: 0.3 }),
    paint: craft({ rough: 0.38, grain: 0.05, bump: 0.002, rim: 0.32 }),
    clay: craft({ rough: 0.84, grain: 0.18, bump: 0.009, rim: 0.26 }),
    paper: craft({ rough: 0.94, grain: 0.05, bump: 0.003, rim: 0.15, side: THREE.DoubleSide }),
    fold: craft({ rough: 0.86, grain: 0.05, bump: 0, rim: 0.1, flat: true, side: THREE.DoubleSide }),
    plush: craft({ rough: 1, grain: 0.22, freq: 14, bump: 0.012, rim: 0.7, rimColor: 0xffd9b0 }),
    cotton: craft({ rough: 1, grain: 0.06, freq: 6, bump: 0.008, rim: 0.45, rimColor: 0xfff0dc, env: 0.8 }),
    leaf: craft({ rough: 0.52, grain: 0.14, rim: 0.5, rimColor: 0xe6f09a, side: THREE.DoubleSide }),
    soil: craft({ rough: 1, grain: 0.42, freq: 10, bump: 0.012, rim: 0.2 }),
    metal: craft({ rough: 0.26, metal: 0.95, grain: 0, bump: 0, rim: 0.2, env: 1.5 }),
    drop: craft({ rough: 0.12, grain: 0, bump: 0, rim: 0.9, rimColor: 0xd8f4ff, env: 1.6, emissive: 0x1c5a78, emissiveIntensity: 0.55 }),
    water: tinted(glass(0xffffff, 0.64, 0.92)),
    waterTop: tinted(glass(0xffffff, 0.56, 0.88)),
    lip: glass(0xeaf7f4, 0.52, 0.78),
    shine: new THREE.MeshBasicMaterial({ color: 0xfffaf0, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }),
    glassBack: glass(0xe6f4f2, 0.04, 0.34, THREE.BackSide),
    glassFront: glass(0xf2fbfa, 0.03, 0.46),
  };
}
export type Materials = ReturnType<typeof makeMaterials>;

// ---------------------------------------------------------------- vẽ mèo

/** Nét sáp và cây sáp vẽ ra nó cùng một màu. */
const WAX = 0xe4562f;
const ORANGE = "#e4562f";
const PENCIL = "#6f6a64";
/** Tranh mèo vẽ dở trên khung 1000 × 860: đầu, mắt, tai trái đã tô sáp; tai phải và râu phải mới phác chì. */
const CAT_DONE: Stroke[] = [
  { pts: arcPts(500, 520, 270, 225, -0.95, -0.95 + Math.PI * 2 - 0.62, 90, 0.012), color: ORANGE, w: 38 },
  { pts: [[430, 300], [345, 215], [262, 128], [238, 262], [250, 400]], color: ORANGE, w: 40 },
  { pts: arcPts(400, 490, 15, 24, 0, 6.4, 16), color: "#3a2f2c", w: 34 },
  { pts: arcPts(600, 490, 15, 24, 0, 6.4, 16), color: "#3a2f2c", w: 34 },
  { pts: [[478, 575], [522, 575], [500, 598], [478, 575]], color: "#d9786a", w: 22 },
  { pts: [...arcPts(460, 600, 40, 36, 2.7, 0, 14), ...arcPts(540, 600, 40, 36, Math.PI, 0.45, 14)], color: "#3a2f2c", w: 15 },
  { pts: [[270, 545], [110, 512]], color: ORANGE, w: 20 },
  { pts: [[272, 595], [112, 612]], color: ORANGE, w: 20 },
];
const CAT_SKETCH: [number, number][][] = [
  [[570, 300], [655, 215], [738, 128], [762, 262], [750, 400]],
  [[730, 545], [890, 512]],
  [[728, 595], [888, 612]],
];

function sketchPad(M: Materials, W: number, H: number): { group: THREE.Group; page: (x: number, y: number, z?: number) => THREE.Vector3 } {
  const group = new THREE.Group();
  const tex = canvas(800, Math.round((800 * H) / W), (c) => {
    c.scale(0.8, 0.8);
    const h = (1000 * H) / W;
    c.fillStyle = "#fdf5e3";
    c.fillRect(0, 0, 1000, h);
    noiseFill(c, 1000, h, 5000, 5, 0.07);
    c.setLineDash([16, 15]);
    c.strokeStyle = PENCIL;
    c.globalAlpha = 0.8;
    c.lineWidth = 9;
    c.lineCap = c.lineJoin = "round";
    for (const line of CAT_SKETCH) {
      c.beginPath();
      line.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    }
    c.globalAlpha = 1;
    for (const s of CAT_DONE) crayon(c, s, 0, 1, 0.62);
  });
  const p = new Parts().add(rbox(W + 0.16, H + 0.2, 0.09, 0.045, 2), 0x35606a, { p: [0, H / 2 + 0.05, -0.1] });
  for (let i = 0; i < 4; i++) p.add(rbox(W - 0.02 * i, H, 0.022, 0.01, 1), i % 2 ? 0xf1e4c8 : 0xe5d5b4, { p: [0.012 * i, H / 2 - 0.014 * i, -0.048 + i * 0.018] });
  p.mesh(M.paper, group);
  const sheet = new THREE.PlaneGeometry(W - 0.05, H - 0.03, 14, 14);
  const a = sheet.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i++) {
    const u = a.getX(i) / W + 0.5;
    const v = 0.5 - a.getY(i) / H;
    a.setZ(i, 0.036 + 0.16 * Math.pow(ss(0.6, 1, u) * ss(0.7, 1, v), 1.3)); // góc giấy hơi vênh
  }
  sheet.computeVertexNormals();
  const page = new THREE.Mesh(sheet, craft({ map: tex, vc: false, rough: 0.95, grain: 0.03, bump: 0, rim: 0 }));
  page.position.y = H / 2;
  page.receiveShadow = true;
  group.add(page);
  const coils = new Parts();
  const n = 9;
  for (let i = 0; i < n; i++) coils.add(new THREE.TorusGeometry(0.09, 0.019, 6, 14), 0xe9d6b0, { p: [mix(-W / 2 + 0.16, W / 2 - 0.16, i / (n - 1)), H + 0.03, -0.02], r: [0, Math.PI / 2 + 0.18, 0] });
  coils.mesh(M.metal, group, false);
  return { group, page: (x, y, z = 0.05) => V((x / 1000 - 0.5) * W, H - (y / 1000) * W, z) };
}

/** Cây sáp: mũi ở gốc toạ độ, thân hướng +y. */
export function crayonStick(M: Materials, color: number, len: number, r: number): THREE.Mesh {
  const body = len - 0.36;
  const mid = 0.36 + body / 2;
  const label = new THREE.Color(color).lerp(new THREE.Color(0xffe0c8), 0.3).getHex();
  return new Parts()
    .add(lathe([[0.0001, 0], [0.035, 0.012], [r * 0.7, 0.32], [r * 0.9, 0.35], [r * 0.98, 0.38]], 20, false), color)
    .add(rboxCylinder(r, body), color, { p: [0, mid, 0] })
    .add(new THREE.CylinderGeometry(r * 1.05, r * 1.05, body * 0.64, 20, 1, true), label, { p: [0, mid, 0] })
    .add(new THREE.CylinderGeometry(r * 1.07, r * 1.07, 0.05, 20, 1, true), 0xfff1dc, { p: [0, mid + body * 0.26, 0] })
    .add(new THREE.CylinderGeometry(r * 1.07, r * 1.07, 0.05, 20, 1, true), 0xfff1dc, { p: [0, mid - body * 0.26, 0] })
    .mesh(M.paint);
}
/** Trụ bo mép. */
function rboxCylinder(r: number, h: number): THREE.BufferGeometry {
  const b = Math.min(0.035, r * 0.3);
  return lathe([[0.0001, -h / 2], [r - b, -h / 2], [r - b * 0.3, -h / 2 + b * 0.3], [r, -h / 2 + b], [r, h / 2 - b], [r - b * 0.3, h / 2 - b * 0.3], [r - b, h / 2], [0.0001, h / 2]], 20, false);
}

/** Mèo bông ngồi: đầu có tai liền khối, mắt cúc, đuôi vòng. */
export function plushCat(M: Materials): { group: THREE.Group; head: THREE.Group } {
  const group = new THREE.Group();
  const head = new THREE.Group();
  const fur = new THREE.Color(0xec8a4c);
  const cream = new THREE.Color(0xffecd2);
  const stripe = new THREE.Color(0xc9622f);
  const tint = (belly: number, bands: number) => {
    const c = new THREE.Color();
    return c.copy(fur).lerp(stripe, 0.75 * bands).lerp(cream, belly);
  };
  const body = sculpt((d) => V(d.x * (0.4 - 0.09 * ss(-0.3, 0.9, d.y)), 0.4 + d.y * 0.42, d.z * (0.36 - 0.07 * ss(-0.3, 0.9, d.y)) + 0.02), 32, 24);
  const tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.22, 0.12, -0.24), V(0.52, 0.12, -0.12), V(0.6, 0.2, 0.18), V(0.5, 0.42, 0.26), V(0.56, 0.56, 0.24)]), 20, 0.085, 10);
  const p = new Parts()
    .add(body, (q) => tint(ss(0.2, 0.32, q.z) * ss(0.26, 0.12, Math.abs(q.x)), ss(0.45, 0.85, Math.sin(q.y * 21)) * ss(0.12, -0.05, q.z)))
    .add(tail, (q) => tint(0, ss(0.2, 0.7, Math.sin((q.x + q.y * 1.4) * 17))))
    .add(sph(0.086, 12, 8), 0xc9622f, { p: [0.56, 0.57, 0.24] });
  for (const s of [-1, 1]) {
    p.add(sculpt((d) => V(d.x * 0.115, d.y * 0.085, d.z * 0.16), 14, 10), 0xffecd2, { p: [s * 0.18, 0.085, 0.34] });
    p.add(new THREE.CapsuleGeometry(0.085, 0.24, 4, 12), 0xec8a4c, { p: [s * 0.19, 0.3, 0.27], r: [-0.2, 0, s * 0.1] });
  }
  p.mesh(M.plush, group);
  // đầu: hai tai là hai chỗ kéo cao của cùng một mặt nên không có đường nối
  const earDir = [V(-0.62, 0.8, 0).normalize(), V(0.62, 0.8, 0).normalize()];
  const skull = sculpt((d) => {
    let ear = 0;
    for (const e of earDir) ear += Math.exp(-Math.pow(Math.acos(clamp(d.dot(e), -1, 1)) / 0.235, 1.55)) * (1 - 0.25 * Math.max(0, d.z));
    const cheek = 0.03 * Math.exp(-((Math.abs(d.x) - 0.6) ** 2) / 0.05 - ((d.y + 0.3) ** 2) / 0.08) * Math.max(0, d.z);
    return V(d.x * (0.45 + cheek), d.y * 0.37, d.z * 0.37).addScaledVector(d, ear * 0.27);
  }, 60, 44);
  const skullColor = (q: THREE.Vector3) => {
    const muzzle = Math.exp(-(q.x ** 2) / 0.034 - ((q.y + 0.13) ** 2) / 0.016) * ss(0.1, 0.28, q.z);
    const brow = ss(0.55, 0.9, Math.cos(q.x * 26)) * ss(0.16, 0.24, q.y) * ss(0.2, 0.12, Math.abs(q.x)) * ss(-0.05, 0.1, q.z);
    const inner = Math.exp(-((Math.abs(q.x) - 0.36) ** 2) / 0.004 - ((q.y - 0.42) ** 2) / 0.012) * ss(0, 0.05, q.z);
    return tint(muzzle, brow).lerp(new THREE.Color(0xf7b39a), inner * 0.9);
  };
  new Parts().add(skull, skullColor).mesh(M.plush, head);
  const face = new Parts().add(sph(0.034, 12, 8), 0xd9695a, { p: [0, -0.075, 0.375], s: [1.25, 0.85, 0.6] });
  for (const s of [-1, 1]) {
    face.add(sph(0.05, 14, 10), 0x2a1a16, { p: [s * 0.17, 0.015, 0.338], s: [1, 1.15, 0.55] }).add(sph(0.014, 6, 5), 0xffffff, { p: [s * 0.17 - 0.014, 0.038, 0.364] });
    face.add(new THREE.TorusGeometry(0.045, 0.011, 5, 10, Math.PI), 0x5a2c20, { p: [s * 0.045, -0.115, 0.366], r: [0.15, 0, Math.PI] });
  }
  face.mesh(M.paint, head, false);
  head.position.set(0, 1.04, 0.05);
  group.add(head);
  return { group, head };
}

export function catItem(M: Materials): DeskItem {
  const group = new THREE.Group();
  const pad = sketchPad(M, 2.15, 1.86);
  pad.group.rotation.set(-0.3, 0.06, 0);
  pad.group.position.set(-0.3, 0.02, -0.15);
  group.add(pad.group);
  // que chống sau lưng
  new Parts().add(rbox(0.4, 1.3, 0.09, 0.04, 1), 0xb98450, { p: [-0.3, 0.62, -0.92], r: [0.32, 0, 0] }).mesh(M.wood, group);
  // cây sáp tựa trên trang, mũi ở đúng chỗ nét vừa dừng
  const stick = crayonStick(M, WAX, 1.12, 0.105);
  const tip = pad.page(668, 322, 0.11);
  stick.position.copy(tip);
  stick.rotation.set(0.24, 0, -0.72);
  pad.group.add(stick);
  const cat = plushCat(M);
  cat.group.position.set(1.24, 0, 0.45);
  cat.group.rotation.y = -0.3;
  cat.group.scale.setScalar(0.98);
  group.add(cat.group);
  contact(group, [[-0.3, -0.35, 1.55, 0.95, 0.62], [-0.3, 0, 1.3, 0.24, 0.5], [1.28, 0.45, 0.72, 0.62, 0.72]]);
  return {
    group,
    play(k, t) {
      cat.head.rotation.z = 0.2 * k * Math.sin(t * 5);
      cat.head.rotation.x = -0.08 * k;
      // cây sáp nhúc nhích như muốn tô tiếp cái tai
      stick.position.x = tip.x + 0.06 * k * Math.sin(t * 9);
      stick.position.y = tip.y + 0.05 * k * Math.sin(t * 9 + 0.6);
    },
  };
}

// ---------------------------------------------------------------- vẽ nhà

/** side: khối nhà đồ chơi đứng bên phải (1) hay trái (-1) tấm bảng. */
export function houseItem(M: Materials, side: 1 | -1 = 1): DeskItem {
  const group = new THREE.Group();
  const board = new THREE.Group();
  board.rotation.set(-0.27, 0, 0);
  board.position.set(-0.28 * side, 0.02, -0.2);
  group.add(board);
  const W = 2.1;
  const H = 1.68;
  const tex = canvas(720, 576, (c) => {
    c.scale(1.2, 1.2);
    c.fillStyle = "#34474a";
    c.fillRect(0, 0, 600, 480);
    noiseFill(c, 600, 480, 2600, 9, 0.1);
    // vệt phấn đã lau
    for (const [x, y, rx] of [[300, 130, 240], [330, 330, 190], [170, 250, 130]] as const) {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, "rgba(255,255,255,.085)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.save();
      c.translate(x, y);
      c.scale(1, 0.32);
      c.fillStyle = g;
      c.fillRect(-rx, -rx, rx * 2, rx * 2);
      c.restore();
    }
    const line = (pts: [number, number][], color: string, w: number) => crayon(c, { pts, color, w }, 0, 1, 0.58);
    const white = "#fff6e0";
    const yellow = "#f6c65c";
    line([[168, 226], [166, 404], [434, 402], [432, 226]], white, 19);
    line([[124, 240], [299, 74], [478, 242], [124, 240]], yellow, 22);
    line([[262, 400], [264, 304], [338, 304], [340, 400]], "#f08a6c", 18);
    line([[194, 262], [240, 262], [240, 306], [194, 306], [194, 262]], white, 13);
    line([[364, 262], [410, 262], [410, 306], [364, 306], [364, 262]], white, 13);
    line([[392, 142], [392, 84], [426, 84], [426, 174]], yellow, 17);
    line([[50, 412], [550, 410]], "#9cc58a", 18);
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), craft({ map: tex, vc: false, rough: 0.92, grain: 0.05, bump: 0, rim: 0.1 }));
  face.position.set(0, H / 2 + 0.12, 0.012);
  face.receiveShadow = true;
  board.add(face);
  new Parts()
    .add(rbox(W + 0.3, 0.22, 0.2, 0.07, 2), 0xd09a5e, { p: [0, 0.1, 0] }, 0.2)
    .add(rbox(W + 0.3, 0.22, 0.2, 0.07, 2), 0xdba86c, { p: [0, H + 0.14, 0] })
    .add(rbox(0.22, H + 0.2, 0.19, 0.07, 2), 0xd6a166, { p: [-W / 2 - 0.05, H / 2 + 0.12, 0] })
    .add(rbox(0.22, H + 0.2, 0.19, 0.07, 2), 0xd6a166, { p: [W / 2 + 0.05, H / 2 + 0.12, 0] })
    .add(rbox(W, H, 0.05, 0.02, 1), 0x2c3a3b, { p: [0, H / 2 + 0.12, -0.03] })
    .add(rbox(0.4, 1.3, 0.1, 0.04, 1), 0xb98450, { p: [0, 0.6, -0.55], r: [0.62, 0, 0] })
    .mesh(M.wood, board);
  // nhà khối gỗ: hai khối xếp chồng, cùng màu với nét phấn
  const toy = new THREE.Group();
  const roof = new THREE.Shape();
  roof.moveTo(-0.52, 0);
  roof.lineTo(0.52, 0);
  roof.lineTo(0, 0.5);
  roof.closePath();
  const prism = new THREE.ExtrudeGeometry(roof, { depth: 0.52, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 });
  prism.translate(0, 0, -0.26);
  const top = new Parts().add(prism, 0xf0b645, { p: [0, 0.8, 0] }).add(rbox(0.16, 0.36, 0.16, 0.035, 2), 0xe8604a, { p: [0.27, 1.16, 0] }).mesh(M.paint, toy);
  new Parts()
    .add(rbox(0.84, 0.74, 0.62, 0.07, 2), 0xf4dcb4, { p: [0, 0.37, 0] }, 0.16)
    .add(rbox(0.23, 0.4, 0.05, 0.022, 1), 0xe8604a, { p: [0, 0.23, 0.31] })
    .add(rbox(0.15, 0.15, 0.04, 0.02, 1), 0x5a86c9, { p: [-0.27, 0.46, 0.31] })
    .add(rbox(0.15, 0.15, 0.04, 0.02, 1), 0x5a86c9, { p: [0.27, 0.46, 0.31] })
    .mesh(M.wood, toy);
  toy.position.set(1.08 * side, 0, 0.5);
  toy.scale.setScalar(0.88);
  toy.rotation.y = -0.34 * side;
  group.add(toy);
  // khổ ngang có sổ vẽ mèo đứng ngay trước: phấn nằm đó chỉ ló ra một mẩu
  if (side > 0) new Parts()
    .add(new THREE.CapsuleGeometry(0.085, 0.46, 5, 14), 0xfff8ea, { p: [-0.05 * side, 0.085, 0.66], r: [0, 0.3, Math.PI / 2] })
    .add(new THREE.CapsuleGeometry(0.085, 0.2, 5, 14), 0xf3c054, { p: [-0.75 * side, 0.085, 0.7], r: [0, -0.5, Math.PI / 2] })
    .mesh(M.clay, group);
  const chalkShade: [number, number, number, number, number][] = [[-0.05, 0.67, 0.45, 0.18, 0.55], [-0.75, 0.71, 0.3, 0.18, 0.5]];
  contact(group, [[-0.28 * side, -0.35, 1.6, 0.9, 0.62], [-0.28 * side, 0, 1.3, 0.22, 0.5], [1.12 * side, 0.5, 0.7, 0.55, 0.72], ...(side > 0 ? chalkShade : [])]);
  return {
    group,
    play(k, t) {
      const u = Math.max(0, Math.sin(t * 4.2)) * k; // mái nhấc lên rồi đặt xuống khối nhà
      top.position.y = 0.2 * u;
      top.rotation.z = 0.1 * u;
    },
  };
}

// ---------------------------------------------------------------- gấp sao

/** Sao giấy phồng năm cánh, mỗi cánh hai mặt nghiêng. */
function puffyStar(size: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const shades = [new THREE.Color(0xf4ae22), new THREE.Color(0xd98618), new THREE.Color(0xffc93f)];
  const rim = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 0.56 : 1.04;
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    return V(Math.cos(a) * r, Math.sin(a) * r, 0);
  });
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, shade: THREE.Color, flip: boolean) => {
    for (const p of flip ? [a, c, b] : [a, b, c]) {
      pos.push(p.x * size, p.y * size, p.z * size);
      col.push(shade.r, shade.g, shade.b);
    }
  };
  for (const z of [0.46, -0.46]) {
    for (let i = 0; i < 10; i++) {
      const a = rim[i]!;
      const b = rim[(i + 1) % 10]!;
      const lit = z > 0 ? (i % 2 ? shades[0]! : shades[2]!) : shades[1]!;
      tri(V(0, 0, z), a, b, lit, z < 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}

/** Dải giấy có bề dày, đi theo đường trong mặt phẳng xy, bề rộng theo z. */
function paperStrip(path: THREE.Vector2[], width: number, thick = 0.018): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const n = path.length;
  const normal = (i: number) => {
    const a = path[Math.max(0, i - 1)]!;
    const b = path[Math.min(n - 1, i + 1)]!;
    const d = b.clone().sub(a).normalize();
    return new THREE.Vector2(-d.y, d.x);
  };
  const top = path.map((p, i) => p.clone().addScaledVector(normal(i), thick));
  s.setFromPoints([...path, ...top.reverse()]);
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false });
  g.translate(0, 0, -width / 2);
  return g;
}

export function starItem(M: Materials): DeskItem {
  const group = new THREE.Group();
  const star = new THREE.Mesh(puffyStar(0.96), M.fold);
  star.castShadow = star.receiveShadow = true;
  const holder = new THREE.Group();
  holder.position.set(-0.42, 0.79, -0.1);
  holder.rotation.set(-0.17, 0.14, 0);
  holder.add(star);
  group.add(holder);
  // dải giấy gấp dở: nửa còn phẳng, nửa đã gấp nếp chữ chi dựng lên
  const path: THREE.Vector2[] = [];
  const put = (x: number, y: number) => path.push(new THREE.Vector2(x, y));
  for (let i = 0; i <= 10; i++) put(-1.2 + i * 0.1, 0.012 + 0.05 * Math.pow(1 - i / 10, 3));
  const peaks = [[0.02, 0.36], [0.24, 0.05], [0.42, 0.42], [0.62, 0.05], [0.78, 0.46], [0.94, 0.06]] as const;
  let [px, py] = [-0.2, 0.012];
  for (const [x, y] of peaks) {
    for (let i = 1; i <= 5; i++) put(mix(px, x, i / 5), mix(py, y, i / 5));
    [px, py] = [x, y];
  }
  const strip = new Parts().add(paperStrip(path, 0.4), (p) => new THREE.Color(p.x > -0.2 && Math.floor((p.x + 0.2) / 0.2) % 2 ? 0xdf5a45 : 0xee7259)).mesh(M.fold, group);
  strip.position.set(0.18, 0, 0.92);
  strip.rotation.y = 0.12;
  // tờ giấy vuông màu ngọc nằm chờ
  new Parts().add(rbox(0.86, 0.03, 0.86, 0.012, 1), 0x4f9490, { p: [0.92, 0.018, -0.1], r: [0, 0.35, 0] }).add(rbox(0.86, 0.03, 0.86, 0.012, 1), 0xf6ead2, { p: [0.94, 0.05, -0.08], r: [0, 0.12, 0] }).mesh(M.paper, group);
  contact(group, [[-0.42, -0.1, 1.05, 0.55, 0.62], [0.15, 0.94, 1.45, 0.34, 0.5], [0.95, -0.08, 0.72, 0.68, 0.42]]);
  return {
    group,
    play(k, t) {
      holder.rotation.y = 0.14 + 0.5 * k * Math.sin(t * 3);
      strip.scale.set(1, 1 + 0.35 * k * Math.sin(t * 6), 1);
    },
  };
}

// ---------------------------------------------------------------- vì sao mưa

function rainDrops(M: Materials, n: number, w: number, top: number, bottom: number) {
  const geo = new Parts().add(sculpt((q) => V(q.x * 0.04, q.y > 0 ? q.y * 0.15 : q.y * 0.05, q.z * 0.04), 8, 8), 0x8fd4ea).geometry();
  const mesh = new THREE.InstancedMesh(geo, M.drop, n);
  mesh.castShadow = false;
  mesh.frustumCulled = false;
  const r = rng(3);
  const seeds = Array.from({ length: n }, (_, i) => {
    const a = i * 2.39996;
    const q = Math.sqrt((i + 0.5) / n) * w;
    return { x: Math.cos(a) * q, z: Math.sin(a) * q * 0.8, off: r(), speed: 0.75 + r() * 0.5 };
  });
  const m = new THREE.Matrix4();
  return {
    mesh,
    update(t: number) {
      seeds.forEach((s, i) => {
        const u = (t * 0.55 * s.speed + s.off) % 1;
        const k = Math.min(1, u * 9) * mix(0.8, 1.15, s.speed - 0.75);
        m.makeScale(k, k, k).setPosition(s.x, mix(top, bottom, u * u * 0.55 + u * 0.45), s.z);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

const JAR_WALL: [number, number][] = [[0.0001, 0.05], [0.8, 0.05], [0.97, 0.14], [1.02, 0.5], [1.02, 1.6], [0.98, 1.93], [0.79, 2.18], [0.74, 2.42]];
/** Mặt nước; mép dâng nhẹ lên thành lọ. */
const WATER_Y = 0.7;
const CLOUD_Y = 1.52;

/** Vệt sáng cửa sổ chạy dọc thành lọ, tan ở mọi mép. `at` = góc quanh lọ (0 = phía bé), `half` = nửa bề rộng góc. */
function glassShine(at: number, half: number, y0: number, y1: number, strength: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 8, 16);
  const p = g.attributes.position as THREE.BufferAttribute;
  const rgba = new Float32Array(p.count * 4);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2;
    const v = p.getY(i) + 0.5;
    const a = at + u * half;
    p.setXYZ(i, Math.sin(a) * 1.03, mix(y0, y1, v), Math.cos(a) * 1.03);
    rgba.set([1, 1, 1, strength * (1 - ss(0.35, 1, Math.abs(u))) * ss(0, 0.22, v) * ss(1, 0.86, v)], i * 4);
  }
  g.setAttribute("color", new THREE.BufferAttribute(rgba, 4));
  return g;
}

export function rainItem(M: Materials): DeskItem {
  const group = new THREE.Group();
  const layer = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  // nước trong: thân nước sát thành lọ, mặt nước sáng hơn và vểnh nhẹ ở mép
  const deep = new THREE.Color(0x1c78b4);
  const shallow = new THREE.Color(0x4fb9e2);
  const pale = new THREE.Color(0x9adff5);
  const body = new Parts().add(lathe([[0.0001, 0.09], [0.78, 0.09], [0.945, 0.18], [0.995, 0.5], [1.0, WATER_Y + 0.045]], 48, true, 3), (p) => deep.clone().lerp(shallow, ss(0.1, 0.7, p.y))).geometry();
  layer(body, M.water, 2);
  const top = new Parts().add(lathe([[1.0, WATER_Y + 0.045], [0.965, WATER_Y + 0.012], [0.9, WATER_Y], [0.5, WATER_Y], [0.0001, WATER_Y]], 48, true, 2), (p) => shallow.clone().lerp(pale, ss(0.55, 1, Math.hypot(p.x, p.z)))).geometry();
  layer(top, M.waterTop, 3);
  // mây trắng bồng, đáy phẳng ngả xanh xám, lơ lửng hẳn dưới nút bần
  const grey = new THREE.Color(0x93a6bd);
  const white = new THREE.Color(0xffffff);
  const puff = cloudGeo([[0, 0.06, 0, 0.5], [0.58, -0.06, 0.08, 0.4], [-0.58, -0.08, 0.04, 0.38], [0.27, 0.32, 0, 0.36], [-0.26, 0.26, 0.06, 0.34], [0.14, -0.04, 0.4, 0.36], [-0.34, -0.1, 0.36, 0.28], [0.95, -0.15, 0, 0.24], [-0.94, -0.17, 0, 0.23]], 0, 64, 40);
  const pos = puff.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < -0.2) pos.setY(i, -0.2 + (pos.getY(i) + 0.2) * 0.4);
  puff.computeVertexNormals();
  const cloud = new Parts().add(puff, (p, n) => white.clone().lerp(grey, 0.7 * ss(0.18, -0.3, p.y - n.y * 0.1))).mesh(M.cotton, group, false);
  cloud.scale.setScalar(0.7);
  cloud.position.y = CLOUD_Y;
  const drops = rainDrops(M, 20, 0.52, 1.3, WATER_Y + 0.03);
  group.add(drops.mesh);
  for (const [mat, order] of [[M.glassBack, 1], [M.glassFront, 5]] as const) layer(lathe(JAR_WALL, 44, true, 3), mat, order);
  // miệng lọ: một vành thuỷ tinh dày khép kín ôm quanh nút
  layer(new THREE.TorusGeometry(0.755, 0.06, 12, 56).rotateX(Math.PI / 2).translate(0, 2.36, 0), M.lip, 6);
  layer(glassShine(-0.74, 0.12, 0.42, 1.84, 0.66), M.shine, 7);
  layer(glassShine(-0.5, 0.045, 0.62, 1.7, 0.42), M.shine, 7);
  new Parts()
    .add(wobble(lathe([[0.0001, 2.3], [0.62, 2.3], [0.67, 2.34], [0.745, 2.7], [0.73, 2.77], [0.68, 2.8], [0.0001, 2.81]], 44, false), 0.008), 0xc99a68)
    .add(new THREE.TorusGeometry(0.815, 0.034, 7, 44), C.coral, { p: [0, 2.17, 0], r: [Math.PI / 2, 0, 0] })
    .add(sph(0.055, 10, 7), C.coral, { p: [0.06, 2.17, 0.84] })
    .add(new THREE.CapsuleGeometry(0.024, 0.3, 3, 7), C.coral, { p: [0.15, 1.99, 0.94], r: [0.24, 0, 0.35] })
    .add(new THREE.CapsuleGeometry(0.024, 0.24, 3, 7), C.coral, { p: [-0.02, 2.02, 0.93], r: [0.24, 0, -0.3] })
    .mesh(M.clay, group);
  contact(group, [[0.1, 0, 1.45, 1.35, 0.66]]);
  drops.update(1.3);
  return {
    group,
    play(k, t) {
      drops.update(t);
      cloud.position.y = CLOUD_Y + 0.05 * k * Math.sin(t * 5);
      cloud.rotation.y = 0.35 * k * Math.sin(t * 2.4);
    },
  };
}

// ---------------------------------------------------------------- 3 + 2

export function sumItem(M: Materials): DeskItem {
  const group = new THREE.Group();
  const W = 2.86;
  const y = 1.3;
  const R = 0.3;
  const frame = new Parts().add(rbox(W + 0.6, 0.22, 0.95, 0.09, 3), 0xc98f55, { p: [0, 0.11, 0] }, 0.15);
  for (const s of [-1, 1]) {
    frame
      .add(lathe([[0.17, 0.2], [0.13, 0.34], [0.1, y * 0.6], [0.12, y - 0.05], [0.12, y + 0.1]], 20, true, 3), 0xdba86c, { p: [(s * W) / 2, 0, 0] })
      .add(sph(0.185, 18, 12), 0xc98f55, { p: [(s * W) / 2, y + 0.12, 0] });
  }
  frame.add(new THREE.CylinderGeometry(0.048, 0.048, W, 18), 0xf0d2a0, { p: [0, y, 0], r: [0, 0, Math.PI / 2] }).mesh(M.wood, group);
  const bead = (color: number, xs: number[]) => {
    const p = new Parts();
    for (const x of xs) p.add(lathe([[0.2 * R, -0.72 * R], [0.62 * R, -0.7 * R], [0.98 * R, -0.3 * R], [0.98 * R, 0.3 * R], [0.62 * R, 0.7 * R], [0.2 * R, 0.72 * R]], 30, true, 3), color, { p: [x, y, 0], r: [0, 0, Math.PI / 2] });
    return p.mesh(M.paint, group);
  };
  const step = 0.46;
  bead(C.coral, [0, 1, 2].map((i) => -W / 2 + 0.36 + i * step));
  const rest = W / 2 - 0.36 - step;
  const coming = bead(C.mustard, [rest, rest + step]);
  contact(group, [[0, 0.03, W * 0.66, 0.74, 0.64]]);
  const join = -W / 2 + 0.36 + 3 * step - rest;
  return {
    group,
    // hai hạt vàng chạy tới sát ba hạt đỏ rồi lùi về
    play(k, t) {
      const go = ss(0.1, 0.55, k) * (0.86 + 0.14 * Math.cos(t * 7));
      coming.position.x = join * go;
    },
  };
}

// ---------------------------------------------------------------- cây lớn lên

function leafBlade(len: number, width: number, bend: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 6, 10);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2;
    const v = p.getY(i) + 0.5;
    const half = Math.sin(Math.PI * Math.pow(v, 0.75)) * width * (1 - 0.15 * v);
    p.setXYZ(i, u * half, v * len, -bend * v * v * len + 0.22 * Math.abs(u) * half);
  }
  g.computeVertexNormals();
  return g;
}

function flowerPot(p: Parts, x: number, s: number, tone: number) {
  const c = new THREE.Color(tone);
  p.add(wobble(lathe([[0.0001, 0.02], [0.4, 0.02], [0.46, 0.06], [0.6, 0.76], [0.61, 0.8]], 36, false), 0.007), c.getHex(), { p: [x, 0, 0], s }, 0.22);
  p.add(lathe([[0.61, 0.74], [0.7, 0.75], [0.735, 0.81], [0.73, 0.96], [0.69, 1.01], [0.62, 0.99], [0.6, 0.88]], 36, true, 2), c.clone().multiplyScalar(1.1).getHex(), { p: [x, 0, 0], s });
}

export function plantItem(M: Materials): DeskItem {
  const group = new THREE.Group();
  const spots = [{ x: -1.18, s: 0.72 }, { x: -0.08, s: 0.8 }, { x: 1.16, s: 0.9 }];
  const pots = new Parts();
  const soil = new Parts();
  spots.forEach(({ x, s }, i) => {
    flowerPot(pots, x, s, [0xd88a62, 0xcf7a52, 0xc66b45][i]!);
    soil.add(sculpt((d) => V(d.x * 0.62, 0.86 + d.y * 0.1 + 0.015 * Math.sin(d.x * 19) * Math.sin(d.z * 23), d.z * 0.62), 26, 12), C.soil, { p: [x, 0, 0], s });
  });
  pots.mesh(M.clay, group);
  soil.mesh(M.soil, group, false);
  const young = new THREE.Color(0xa5cf62);
  const old = new THREE.Color(0x558f4a);
  const green = (p: THREE.Vector3) => old.clone().lerp(young, ss(0, 0.7, p.y));
  const plants = spots.map(({ x, s }) => {
    const g = new THREE.Group();
    g.position.set(x, 0.9 * s, 0);
    group.add(g);
    return g;
  });
  const stem = (top: number, r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -0.06, 0), V(0.03, top * 0.35, 0.02), V(-0.03, top * 0.7, 0.02), V(0.01, top, 0.01)]), 14, r, 9);
  // 1: mầm vừa nhú
  new Parts()
    .add(stem(0.2, 0.045), 0xb9dc78)
    .add(leafBlade(0.3, 0.13, 0.5), green, { p: [0.01, 0.17, 0], r: [0, 1.3, -0.85] })
    .add(leafBlade(0.3, 0.13, 0.5), green, { p: [0.01, 0.17, 0], r: [0, -1.3, 0.85] })
    .mesh(M.leaf, plants[0]);
  // 2: cây con bốn lá
  const mid = new Parts().add(stem(0.68, 0.045), 0x9cc65e);
  for (const [y, a, l] of [[0.32, 0.5, 0.46], [0.36, -2.6, 0.46], [0.66, 1.4, 0.52], [0.66, -1.5, 0.5]] as const) mid.add(leafBlade(l, 0.18, 0.55), green, { p: [0, y, 0.01], r: [0, a, a > 0 ? -0.85 : 0.85] });
  mid.mesh(M.leaf, plants[1]);
  // 3: cây lớn nở hoa
  const tall = new Parts().add(stem(1.12, 0.05), 0x86b354);
  for (const [y, a, l] of [[0.3, 0.6, 0.6], [0.36, -2.4, 0.6], [0.68, 1.6, 0.52], [0.72, -1.4, 0.52]] as const) tall.add(leafBlade(l, 0.21, 0.55), green, { p: [0, y, 0.01], r: [0, a, a > 0 ? -0.9 : 0.9] });
  tall.mesh(M.leaf, plants[2]);
  const bloom = new THREE.Group();
  bloom.position.set(0.01, 1.2, 0.06);
  bloom.rotation.x = 0.12;
  const petals = new Parts();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    petals.add(sculpt((d) => V(d.x * 0.125, d.y * 0.2, d.z * 0.045), 12, 8), i % 2 ? 0xffd15c : 0xf7bd3e, { p: [Math.cos(a) * 0.24, Math.sin(a) * 0.24, i % 2 ? 0.012 : -0.012], r: [0, 0, a - Math.PI / 2] });
  }
  petals.add(sculpt((d) => V(d.x * 0.17, d.y * 0.17, d.z * 0.09), 18, 12), 0xb5623a, { p: [0, 0, 0.04] }).mesh(M.clay, bloom);
  plants[2]!.add(bloom);
  contact(group, spots.map(({ x, s }) => [x + 0.06, 0, 0.86 * s, 0.8 * s, 0.68] as [number, number, number, number, number]));
  return {
    group,
    // từng cây vươn lên theo thứ tự lớn dần
    play(k, t) {
      plants.forEach((p, i) => {
        const u = k * Math.max(0, Math.sin(t * 3.4 - i * 0.9));
        p.scale.set(1 - 0.05 * u, 1 + 0.16 * u, 1 - 0.05 * u);
        p.rotation.z = 0.06 * k * Math.sin(t * 3 - i);
      });
    },
  };
}

// ---------------------------------------------------------------- đồ nền

/** Chồng sách: bục của Annie. Mặt trên ở y = BOOKS_TOP. */
export const BOOKS_TOP = 0.88;
export function bookStack(M: Materials): THREE.Group {
  const g = new THREE.Group();
  const p = new Parts();
  const book = (y: number, w: number, h: number, d: number, color: number, turn: number) => {
    const at = (x: number, yy: number, z: number): [number, number, number] => [x * Math.cos(turn) + z * Math.sin(turn), yy, -x * Math.sin(turn) + z * Math.cos(turn)];
    const r: [number, number, number] = [0, turn, 0];
    p.add(rbox(w - 0.14, h - 0.13, d - 0.12, 0.03, 1), 0xf5e8cc, { p: at(0.04, y + h / 2, 0.01), r });
    // vài lằn giấy cho thấy là nhiều trang
    for (let i = 1; i < 4; i++) p.add(rbox(w - 0.2, 0.012, d - 0.112, 0.005, 1), 0xd9c7a0, { p: at(0.04, y + 0.065 + ((h - 0.13) * i) / 4, 0.01), r });
    p.add(rbox(w, 0.075, d, 0.034, 2), color, { p: at(0, y + 0.0375, 0), r }).add(rbox(w, 0.075, d, 0.034, 2), color, { p: at(0, y + h - 0.0375, 0), r });
    p.add(rbox(0.13, h, d, 0.06, 3), color, { p: at(-w / 2 + 0.035, y + h / 2, 0), r });
  };
  book(0, 3.2, 0.5, 2.25, 0x35606a, 0.05);
  book(0.5, 2.75, 0.38, 1.95, 0xc4573f, -0.09);
  p.mesh(M.wood, g);
  contact(g, [[0.1, 0, 2.35, 1.75, 0.66]]);
  return g;
}

export function pencilPot(M: Materials): THREE.Group {
  const g = new THREE.Group();
  const p = new Parts().add(lathe([[0.0001, 0.02], [0.62, 0.02], [0.68, 0.07], [0.7, 1.4], [0.66, 1.44], [0.62, 1.4], [0.6, 0.3]], 44, false), 0x4f8f8a, {}, 0.2);
  p.add(new THREE.CylinderGeometry(0.7, 0.697, 0.2, 44, 1, true), C.cream, { p: [0, 0.98, 0], s: [1.004, 1, 1.004] });
  const pencil = (x: number, z: number, lean: number, color: number, len: number) => {
    const holder = new THREE.Matrix4().compose(V(x, 0.3, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04, 0.3, lean)), V(1, 1, 1));
    const put = (geo: THREE.BufferGeometry, y: number, c: number) => p.add(geo.translate(0, y, 0).applyMatrix4(holder), c);
    put(rboxCylinder(0.1, len), len / 2, color);
    put(lathe([[0.1, 0], [0.03, 0.24], [0.0001, 0.3]], 20, false), len, 0xf0d2a0);
    put(lathe([[0.034, 0], [0.012, 0.07], [0.0001, 0.08]], 14, false), len + 0.235, color);
  };
  pencil(-0.2, 0, 0.16, C.coral, 1.75);
  pencil(0.15, 0.1, -0.12, C.mustard, 1.5);
  pencil(0.28, -0.2, -0.26, 0x3f6cc4, 1.7);
  p.mesh(M.wood, g);
  contact(g, [[0.08, 0, 1, 0.92, 0.62]]);
  return g;
}
