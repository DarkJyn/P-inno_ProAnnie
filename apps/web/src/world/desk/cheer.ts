/**
 * Mừng bé trả lời đúng: pháo giấy và sao vàng bắn lên từ đúng vật bé chọn, bay vòng cung rồi rơi lả tả xuống bàn.
 * Lõi bàn học giữ một bộ duy nhất cho mọi sân khấu; lúc nghỉ không vẽ gì.
 */
import * as THREE from "three";
import { V, clamp, craft, ss } from "./kit";
import { slab, starShape, withDetail } from "./props/shapes";

export const CHEER_S = 3.4;
const PAPERS = 84;
const STARS = 16;
const COLORS = [0xff6f59, 0xffc93c, 0x58b368, 0x3f9fe0, 0xb079d6, 0xff9ecb].map((c) => new THREE.Color(c));
const GOLDS = [0xffd34d, 0xffe9a3, 0xffb92e].map((c) => new THREE.Color(c));
/** Số "ngẫu nhiên" cố định: lần nào mừng cũng đẹp như nhau, soi hình cũng ra y hệt. */
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export function createCheer() {
  const group = new THREE.Group();
  const paper = craft({ rough: 0.55, grain: 0, bump: 0, rim: 0.3, vc: false, side: THREE.DoubleSide });
  // giấy lật mặt khuất nắng vẫn phải tươi màu
  const gold = craft({ rough: 0.4, grain: 0, bump: 0, rim: 0.4, vc: false, emissive: 0xffb62e, emissiveIntensity: 0.45 });
  const make = (g: THREE.BufferGeometry, m: THREE.Material, n: number, tints: THREE.Color[]) => {
    const mesh = new THREE.InstancedMesh(g, m, n);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < n; i++) mesh.setColorAt(i, tints[i % tints.length]!);
    mesh.frustumCulled = false;
    mesh.raycast = () => undefined;
    group.add(mesh);
    return mesh;
  };
  const papers = make(new THREE.PlaneGeometry(0.19, 0.28), paper, PAPERS, COLORS);
  const stars = make(withDetail(0.5, () => slab(starShape(0.21, 0.1, 0.04), 0.06, 0.02, 2)), gold, STARS, GOLDS);
  group.visible = false;

  const from = V();
  let age = CHEER_S;
  /** Vật ở trên cao (đám mây, Mặt Trời) thì bắn thấp hơn, kẻo pháo bay khỏi khung hình. */
  let lift = 1;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const p = V();
  const s = V();

  /** Bắn lên rồi rơi có sức cản; chạm bàn thì nằm lại đó. */
  function fly(i: number, a: number, u: number, seed: number, up: number, wide: number, fall: number, floor: number): boolean {
    const drag = (1 - Math.exp(-2.6 * u)) / 2.6;
    const out = wide * (0.35 + 0.65 * rnd(i, seed + 1));
    const flutter = Math.sin(u * (4 + 3 * rnd(i, seed + 2)) + i) * 0.16 * Math.min(1, u);
    p.set(
      from.x + Math.cos(a) * out * drag + flutter,
      from.y + up * lift * (0.55 + 0.45 * rnd(i, seed + 3)) * drag - fall * (u - drag),
      from.z + 1 + Math.sin(a) * out * 0.55 * drag + 0.5 * drag,
    );
    if (p.y > floor) return false;
    p.y = floor;
    return true;
  }

  return {
    group,
    get active() {
      return age < CHEER_S;
    },
    /** at: chỗ vật đúng (toạ độ thế giới). */
    burst(at: THREE.Vector3): void {
      from.copy(at);
      lift = clamp(1.3 - at.y * 0.19, 0.4, 1.1);
      age = 0;
    },
    stop(): void {
      age = CHEER_S;
      group.visible = false;
    },
    tick(dt: number): void {
      if (age >= CHEER_S) return;
      age += dt;
      group.visible = age < CHEER_S;
      if (!group.visible) return;
      const leave = ss(CHEER_S, CHEER_S - 0.8, age);
      for (let i = 0; i < PAPERS; i++) {
        // bắn thành hai đợt sát nhau cho dày
        const u = Math.max(0, age - (i % 2) * 0.16);
        const down = fly(i, rnd(i, 1) * Math.PI * 2, u, 1, 13, 11, 1.5 + 0.7 * rnd(i, 9), 0.03 + i * 0.0006);
        const spin = u * (3 + 5 * rnd(i, 5));
        e.set(down ? -Math.PI / 2 : spin, down ? 0 : spin * 0.6, i);
        m.compose(p, q.setFromEuler(e), s.setScalar(clamp(u * 9) * leave * (0.8 + 0.5 * rnd(i, 6))));
        papers.setMatrixAt(i, m);
      }
      for (let i = 0; i < STARS; i++) {
        const u = age;
        fly(i, ((i + 0.6 * rnd(i, 21)) / STARS) * Math.PI * 2, u, 21, 12, 10, 1.7, 0.2);
        const twinkle = 0.85 + 0.15 * Math.sin(u * 11 + i * 2);
        e.set(0, Math.sin(u * 3 + i) * 0.6, u * (i % 2 ? 1.7 : -1.7) + i);
        m.compose(p, q.setFromEuler(e), s.setScalar(clamp(u * 7) * ss(2.6, 1.7, u) * twinkle * (0.8 + 0.7 * rnd(i, 26))));
        stars.setMatrixAt(i, m);
      }
      papers.instanceMatrix.needsUpdate = stars.instanceMatrix.needsUpdate = true;
    },
    dispose(): void {
      for (const mesh of [papers, stars]) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      paper.dispose();
      gold.dispose();
    },
  };
}
