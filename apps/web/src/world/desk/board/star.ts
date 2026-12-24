/** Ngũ giác giấy đã cuốn kín phồng dần thành ngôi sao: một lưới liền, năm cạnh ấn lõm riêng từng cạnh. */
import * as THREE from "three";
import { canvas, mix, noiseFill, ss } from "../kit";

const SEG = 200;
const RINGS = 17;
const HALF = Math.PI / 5;
const TAU = Math.PI * 2;

export interface StarShape {
  /** Độ lõm từng cạnh 0..1; cạnh 0 nằm ngay bên phải đỉnh trên cùng, đi theo chiều kim đồng hồ. */
  dents: readonly number[];
  /** Bề dày nửa khối khi còn là ngũ giác, so với bán kính. */
  flat: number;
}

/** Bán kính viền theo góc: đa giác 10 đỉnh, góc nhọn. */
function rim(a: number, dents: readonly number[]): { r: number; dent: number; f: number } {
  const turn = (((a % TAU) + TAU) % TAU) / (HALF * 2);
  const edge = Math.floor(turn) % 5;
  const f = Math.abs(turn - Math.floor(turn) - 0.5) * 2; // 0 = giữa cạnh, 1 = đỉnh
  const dent = dents[edge] ?? 0;
  const mid = mix(Math.cos(HALF), 0.6, dent);
  const phi = f * HALF;
  const r = (mid * Math.sin(HALF)) / (mid * Math.sin(phi) + Math.sin(HALF - phi));
  return { r, dent, f };
}

/** Viền bo tròn: lấy trung bình viền nhọn quanh góc đó, đầu cánh và đáy khe đều mềm. */
function softRim(a: number, dents: readonly number[]) {
  const e = rim(a, dents);
  let sum = 0;
  let all = 0;
  for (let i = -7; i <= 7; i++) {
    const w = Math.exp((-i * i) / 14);
    sum += w * rim(a + i * 0.019, dents).r;
    all += w;
  }
  return { ...e, r: sum / all };
}

export class PuffyStar {
  readonly mesh: THREE.Mesh;
  private readonly pos: THREE.BufferAttribute;
  private key = "";

  constructor(material: THREE.Material) {
    const n = (RINGS * SEG + 1) * 2;
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", this.pos);
    g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    const idx: number[] = [];
    const side = RINGS * SEG + 1;
    const at = (s: number, r: number, i: number) => s * side + (r === 0 ? 0 : 1 + (r - 1) * SEG + (i % SEG));
    for (const s of [0, 1]) {
      const tri = (a: number, b: number, c: number) => (s ? idx.push(a, c, b) : idx.push(a, b, c));
      for (let i = 0; i < SEG; i++) {
        tri(at(s, 0, 0), at(s, 1, i + 1), at(s, 1, i));
        for (let r = 1; r < RINGS; r++) {
          tri(at(s, r, i), at(s, r, i + 1), at(s, r + 1, i));
          tri(at(s, r, i + 1), at(s, r + 1, i + 1), at(s, r + 1, i));
        }
      }
    }
    // hai mặt dùng chung vòng viền để pháp tuyến liền qua mép
    const seam = (RINGS - 1) * SEG + 1;
    g.setIndex(idx.map((v) => (v >= side + seam ? v - side : v)));
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.shape({ dents: [0, 0, 0, 0, 0], flat: 0.2 });
  }

  shape(s: StarShape): void {
    const key = s.dents.map((d) => d.toFixed(3)).join() + s.flat.toFixed(3);
    if (key === this.key) return;
    this.key = key;
    const puff = s.dents.reduce((a, b) => a + b, 0) / 5;
    const uv = this.mesh.geometry.attributes.uv as THREE.BufferAttribute;
    const edge = Array.from({ length: SEG }, (_, i) => softRim((i / SEG) * TAU, s.dents));
    const plain = Array.from({ length: SEG }, (_, i) => softRim((i / SEG) * TAU, []).r);
    let v = 0;
    for (const side of [1, -1]) {
      for (let r = 0; r <= RINGS; r++) {
        const q = Math.sin(((r / RINGS) * Math.PI) / 2); // dồn vòng về mép để mép tròn
        for (let i = 0; i < (r ? SEG : 1); i++) {
          const a = (i / SEG) * TAU;
          const e = edge[i]!;
          const rho = e.r * q;
          const pillow = s.flat * Math.pow(Math.max(0, 1 - Math.pow(q, 9)), 0.5);
          // sao phồng: vòm ở giữa, sống nổi chạy ra đầu cánh, thung lũng chạy về khe
          const ridge = 1 + 0.16 * e.dent * q * (2 * ss(0, 1, e.f) - 1);
          const dome = 0.5 * Math.pow(Math.max(0, 1 - Math.pow(q, 1.75)), 0.62) * ridge;
          const z = mix(pillow, Math.max(dome, 0), ss(0, 1, puff) * 0.86 + 0.14 * puff * e.dent);
          const x = Math.sin(a) * rho;
          const y = Math.cos(a) * rho;
          this.pos.setXYZ(v, x, y, z * side);
          // tranh dán theo hình lúc còn là ngũ giác nên nếp giấy phồng theo sao
          const flatR = q * plain[i]!;
          uv.setXY(v, 0.5 + Math.sin(a) * flatR * 0.48, 0.5 + Math.cos(a) * flatR * 0.48);
          v++;
        }
      }
    }
    this.pos.needsUpdate = uv.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
    this.mesh.geometry.computeBoundingSphere();
  }
}

/** Mặt giấy của ngôi sao. `folded`: thấy mép lớp giấy trên cùng (lúc còn là ngũ giác vừa gấp); món trưng bày thì trơn. */
export function starMap(outside: string, edge: string, folded = true): THREE.CanvasTexture {
  const N = 1024;
  return canvas(N, N, (c) => {
    c.fillStyle = outside;
    c.fillRect(0, 0, N, N);
    const p = (k: number): [number, number] => {
      const a = (k * TAU) / 5;
      return [N / 2 + Math.sin(a) * N * 0.48, N / 2 - Math.cos(a) * N * 0.48];
    };
    if (!folded) return noiseFill(c, N, N, 2600, 17, 0.04);
    // lớp trên cùng phủ hết trừ một góc: thấy lớp dưới sẫm hơn chút và bóng của mép giấy
    const [a, b, tip] = [p(1), p(4), p(0)];
    c.save();
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.lineTo(tip[0], tip[1] - 60);
    c.closePath();
    c.clip();
    c.fillStyle = edge;
    c.globalAlpha = 0.14;
    c.fillRect(0, 0, N, N);
    c.globalAlpha = 1;
    const g = c.createLinearGradient(0, a[1], 0, a[1] - 46);
    g.addColorStop(0, "rgba(120,60,0,.28)");
    g.addColorStop(1, "rgba(120,60,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, N, N);
    c.restore();
    c.lineCap = "round";
    c.strokeStyle = "rgba(255,238,180,.4)";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(a[0], a[1] + 3);
    c.lineTo(b[0], b[1] + 3);
    c.stroke();
    noiseFill(c, N, N, 2600, 17, 0.04);
  });
}
