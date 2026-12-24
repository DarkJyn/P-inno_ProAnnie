/**
 * Hai đáp án của chuyện con ếch, nặn riêng cho bục gỗ: nòng nọc nằm nghiêng để bé thấy trọn cái đuôi,
 * và ổ trứng ếch (chùm hạt thạch nhỏ có chấm đen) thay cho quả trứng chim của bộ đồ chơi.
 */
import * as THREE from "three";
import type { StageChoice, StageQuiz } from "@proannie/edukit/stage";
import { Parts, V, craft, glass, mix, rng, sph, ss } from "../kit";
import { Clay, type Vec3 } from "../props/clay";
import { toyMaterial } from "../props/material";
import { Toy } from "../props/toy";
import type { DeskProp } from "../set";

/** Cùng ba sắc xanh với nòng nọc dưới ao và chú ếch trên lá súng. */
const TOP = new THREE.Color(0x5f9238);
const SIDE = new THREE.Color(0x86b84c);
const BELLY = new THREE.Color(0xf1ecc0);
const FIN = new THREE.Color(0xc3dd8c);

/** "Quả trứng" trong câu hỏi về ếch là trứng ếch; trong chuyện con gà thì vẫn là trứng gà. */
export function isSpawn(quiz: StageQuiz, choice: StageChoice): boolean {
  if (choice.prop !== "egg") return false;
  const right = quiz.choices.find((c) => c.correct)?.prop;
  return right === "tadpole" || right === "frog" || /ếch|nòng nọc/i.test(`${quiz.question} ${choice.label}`.normalize("NFC"));
}

/** Đáp án vẽ riêng cho chuyện con ếch; null = dùng món của bộ đồ chơi. `size` là bề ngang. */
export function pondling(quiz: StageQuiz, choice: StageChoice, size: number): DeskProp | null {
  if (choice.prop === "tadpole") return tadpole(size);
  return isSpawn(quiz, choice) ? spawn(size * 0.92) : null;
}

/** Vây mỏng chạy dọc sống đuôi: ống dẹt, cao dần rồi thon lại, trùm quá chóp đuôi một chút. */
function finBlade(spine: THREE.CatmullRomCurve3): THREE.BufferGeometry {
  const [along, around] = [32, 10];
  const pos: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= along; i++) {
    const u = mix(0.1, 1.1, i / along);
    const c = spine.getPoint(Math.min(1, u));
    const d = spine.getTangent(Math.min(1, u));
    if (u > 1) c.addScaledVector(d, (u - 1) * spine.getLength());
    const side = V(d.z, 0, -d.x).normalize();
    const up = V().crossVectors(d, side).normalize();
    if (up.y < 0) up.negate();
    const v = i / along;
    const tall = 0.25 * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.78)), 0.62) + 0.002;
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2;
      const p = c.clone().addScaledVector(up, Math.sin(a) * tall).addScaledVector(side, Math.cos(a) * Math.min(0.03, tall));
      pos.push(p.x, p.y, p.z);
      const n = i * around + j;
      const m = i * around + ((j + 1) % around);
      if (i < along) index.push(n, m, n + around, m, m + around, n + around);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function tadpole(size: number): DeskProp {
  const head: Vec3 = [-0.42, 0.42, 0.14];
  // đuôi vắt sang phải, hơi vểnh: nằm gọn trong bục mà vẫn thấy hết từ gốc tới chóp
  const path: Vec3[] = [[-0.2, 0.42, 0.02], [0.12, 0.38, -0.12], [0.4, 0.36, -0.14], [0.64, 0.4, -0.02], [0.78, 0.48, 0.16]];
  const c = new Clay(0x86b84c, 0.14)
    .ball(head, [0.47, 0.42, 0.45])
    .rope(path, [0.32, 0.17, 0.1, 0.055, 0.012], { k: 0.2 }, 28)
    .paint((p, n, base) => {
      base.copy(SIDE).lerp(TOP, 0.8 * ss(0.25, 0.95, n.y));
      base.lerp(BELLY, ss(0.34, 0.14, p.y) * ss(-0.1, 0.25, p.z) * ss(0.2, -0.05, p.x));
    });

  const toy = new Toy(0.7);
  const blade = finBlade(new THREE.CatmullRomCurve3(path.map((p) => V(...p))));
  const cut = blade.index!.count;
  // vây vào trước nên nằm đầu bảng tam giác: tách ra làm lớp trong mờ sau khi gộp
  toy.add(blade, () => FIN, { finish: "paint" }).clay(c, 0.05, "paint");
  const look = V(-0.36, 0, 1).normalize();
  const across = V(look.z, 0, -look.x);
  const from = (x: number, y: number): Vec3 => {
    const p = V(...head).addScaledVector(across, x).addScaledVector(look, 3);
    return [p.x, y, p.z];
  };
  const dir: Vec3 = [-look.x, 0, -look.z];
  for (const s of [-1, 1]) {
    toy.eye(c.hit(from(s * 0.2, 0.52), dir), 0.088, { white: 1.45, tall: 1.1 });
    toy.patch(c, from(s * 0.3, 0.36), dir, 0.075, 0.055, 0xf08a78, 1);
  }
  toy.line(c, [from(-0.13, 0.34), from(-0.07, 0.305), from(0, 0.295), from(0.07, 0.305), from(0.13, 0.34)], dir, 0.016, 0x2c3b22);

  const whole = toy.build(size);
  const group = new THREE.Group();
  const layer = (start: number, count: number, material: THREE.Material) => {
    const g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(whole.attributes)) g.setAttribute(k, a);
    g.setIndex(Array.from(whole.index!.array.slice(start, start + count)));
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  };
  const film = craft({ rough: 0.35, grain: 0, bump: 0, rim: 0.4, rimColor: 0xf4ffc8 });
  film.transparent = true;
  film.opacity = 0.72;
  film.depthWrite = false;
  layer(cut, whole.index!.count - cut, toyMaterial());
  layer(0, cut, film);
  return { group, size: whole.boundingBox!.getSize(V()) };
}

/** Ổ trứng ếch: hạt thạch xếp khít thành mô thấp, mỗi hạt một phôi đen. Bóng đổ do một vòm nhẹ lo thay cho hàng chục hạt. */
function spawn(size: number): DeskProp {
  const R = 0.17;
  const gap = R * 1.72;
  const r = rng(5);
  const spots: THREE.Vector3[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const reach = [0.6, 0.36, 0.1][layer]!;
    // mỗi tầng lệch nửa hạt so với tầng dưới
    const [ox, oz] = [[0, 0], [gap / 2, gap * 0.289], [0, gap * 0.05]][layer] as [number, number];
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        const x = (i + (Math.abs(j) % 2) / 2) * gap + ox;
        const z = j * gap * 0.866 + oz;
        if (Math.hypot(x, z) > reach) continue;
        spots.push(V(x + (r() - 0.5) * 0.05, R + layer * gap * 0.8 + (r() - 0.5) * 0.04, z + (r() - 0.5) * 0.05));
      }
  }
  // lớp trong mờ không ghi chiều sâu nên phải vẽ từ xa tới gần (bé nhìn từ phía trước, trên cao)
  spots.sort((a, b) => a.z + a.y * 0.6 - (b.z + b.y * 0.6));
  const shells = new Parts();
  const cores = new Parts();
  for (const p of spots) {
    shells.add(sph(R, 13, 9), 0xffffff, { p: [p.x, p.y, p.z] });
    cores.add(sph(0.068, 10, 7), 0x2b2a2c, { p: [p.x + (r() - 0.5) * 0.05, p.y + (r() - 0.5) * 0.03, p.z + 0.02], s: [1.2, 0.95, 1] });
  }
  const group = new THREE.Group();
  cores.mesh(craft({ rough: 0.35, grain: 0, bump: 0, rim: 0.4 }), group, false, false);
  shells.mesh(glass(0xe2f5ea, 0.42, 0.94), group, false, false);
  const box = new THREE.Box3().setFromObject(group);
  const s = size / (box.max.x - box.min.x);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  dome.scale.set(0.62, 0.62, 0.6);
  dome.castShadow = true;
  group.add(dome);
  group.scale.setScalar(s);
  return { group, size: box.getSize(V()).multiplyScalar(s) };
}
