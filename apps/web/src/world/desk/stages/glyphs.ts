/**
 * Chữ số nổi bằng ống bo tròn (không cần font, không texture nên sắc nét ở mọi cỡ),
 * và mặt chữ cái vẽ bằng canvas cho khối chữ tiếng Việt.
 */
import * as THREE from "three";
import { canvas, craft, type PartColor, type Parts } from "../kit";

type Pt = [number, number];
const RAD = Math.PI / 180;
const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number): Pt[] => {
  const n = Math.max(5, Math.round(Math.abs(to - from) / 15));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = (from + ((to - from) * i) / n) * RAD;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
};

/** Nét của từng chữ số trong khung cao 1, tâm x = 0. */
const DIGITS: Pt[][][] = [
  [arc(0, 0.5, 0.25, 0.41, 90, 450)],
  [[[-0.17, 0.74], [0.05, 0.91]], [[0.05, 0.91], [0.05, 0.09]]],
  [[...arc(0, 0.67, 0.24, 0.24, 165, -32), [-0.24, 0.09]], [[-0.24, 0.09], [0.25, 0.09]]],
  [arc(-0.01, 0.7, 0.21, 0.21, 150, -90), arc(-0.01, 0.29, 0.24, 0.2, 90, -150)],
  [[[0.09, 0.91], [-0.27, 0.33]], [[-0.27, 0.33], [0.27, 0.33]], [[0.09, 0.91], [0.09, 0.09]]],
  [[[0.2, 0.91], [-0.17, 0.91]], [[-0.17, 0.91], [-0.2, 0.55]], arc(-0.02, 0.34, 0.25, 0.25, 135, -145)],
  [[[0.13, 0.92], [-0.02, 0.79], [-0.15, 0.62], [-0.23, 0.45], ...arc(0, 0.32, 0.24, 0.235, 170, 530)]],
  [[[-0.24, 0.91], [0.24, 0.91]], [[0.24, 0.91], [-0.07, 0.09]]],
  [arc(0, 0.705, 0.19, 0.2, -90, 270), arc(0, 0.295, 0.235, 0.21, 90, 450)],
  [[[-0.13, 0.08], [0.02, 0.21], [0.15, 0.38], [0.23, 0.55], ...arc(0, 0.68, 0.24, 0.235, -10, 350)]],
];
const ADVANCE = 0.68;
const STROKE = 0.095;

/** Bề rộng của số n khi cao 1. */
export const numberWidth = (n: number): number => (String(n).length - 1) * ADVANCE + 0.62;

/** Dán số n cao `h` lên khối `p`; tâm chữ ở `at`, mặt chữ hướng +z, nổi lên khoảng 0,06 h. */
export function addNumber(p: Parts, n: number, h: number, color: PartColor, at: [number, number, number], tiltX = 0, fine = 1): void {
  const text = String(n);
  const place = new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, 0, 0)),
    new THREE.Vector3(h, h, h * 0.62),
  );
  [...text].forEach((ch, i) => {
    const dx = (i - (text.length - 1) / 2) * ADVANCE;
    for (const stroke of DIGITS[Number(ch)]!) {
      const points = stroke.map(([x, y]) => new THREE.Vector3(x + dx, y - 0.5, 0));
      const curve = points.length === 2 ? new THREE.LineCurve3(points[0]!, points[1]!) : new THREE.CatmullRomCurve3(points, false, "centripetal");
      const around = fine < 1 ? 6 : 9;
      p.add(new THREE.TubeGeometry(curve, points.length === 2 ? 1 : Math.round(points.length * (fine < 1 ? 1 : 1.6)), STROKE, around).applyMatrix4(place), color);
      for (const end of [points[0]!, points[points.length - 1]!]) {
        p.add(new THREE.SphereGeometry(STROKE, around, fine < 1 ? 5 : 7).translate(end.x, end.y, end.z).applyMatrix4(place), color);
      }
    }
  });
}

/** Các hàng chấm để đếm, như mặt xúc xắc: ≤ 3 một hàng, còn lại hàng năm. Trả về [x, y] trong ô rộng w, cao h, và bán kính. */
export function pips(n: number, w: number, h: number): { at: Pt[]; r: number } {
  const rows: number[] = n <= 3 ? [n] : n === 4 ? [2, 2] : n === 5 ? [3, 2] : n === 6 ? [3, 3] : n <= 8 ? [4, n - 4] : [];
  if (!rows.length) for (let left = n; left > 0; left -= 5) rows.push(Math.min(5, left));
  const cols = Math.max(...rows, 1);
  const step = Math.min(w / cols, h / Math.max(1, rows.length), w / 3.1);
  const at: Pt[] = [];
  rows.forEach((count, r) => {
    for (let c = 0; c < count; c++) at.push([(c - (n > 8 ? cols - 1 : count - 1) / 2) * step, ((rows.length - 1) / 2 - r) * step]);
  });
  return { at, r: step * 0.36 };
}

// ---------------------------------------------------------------- mặt chữ cái

const FACE = '800 PXpx "Baloo 2", "Nunito", ui-rounded, system-ui, sans-serif';
const PX = 384;

export interface LetterFace {
  mesh: THREE.Mesh;
  /** Vẽ lại (đổi chữ, hoặc font vừa nạp xong). */
  draw(text: string): void;
  dispose(): void;
}

/** Cỡ chữ (phần của cạnh cao) để `text` lọt mặt khối; và chỗ đứng của chữ thứ `index` để đặt dấu lên trên. */
export function letterMetrics(text: string, index: number, aspect: number): { size: number; x: number } {
  const c = document.createElement("canvas").getContext("2d")!;
  c.font = FACE.replace("PX", "100");
  const width = c.measureText(text).width / 100 || 0.6;
  const size = Math.min(0.78, (aspect * 0.92) / width);
  const before = c.measureText(text.slice(0, index)).width / 100;
  const own = c.measureText(text.slice(index, index + 1)).width / 100;
  return { size, x: (before + own / 2 - width / 2) * size };
}

/** Mặt chữ khắc: lòng chữ sẫm, mép dưới hứng sáng. Nền trong suốt nên màu khối vẫn liền. w × h đơn vị. */
export function letterFace(text: string, w: number, h: number, ink: string): LetterFace {
  const aspect = w / h;
  let now = text;
  let gone = false;
  const paint = (c: CanvasRenderingContext2D) => {
    const W = c.canvas.width;
    c.clearRect(0, 0, W, PX);
    const { size } = letterMetrics(now, 0, aspect);
    c.font = FACE.replace("PX", String(Math.round(size * PX)));
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    const y = PX * 0.5 + size * PX * 0.27;
    c.fillStyle = "rgba(255,246,226,.75)";
    c.fillText(now, W / 2 + 2, y + 5);
    c.fillStyle = ink;
    c.fillText(now, W / 2, y);
  };
  const map = canvas(Math.round(PX * aspect), PX, paint);
  const ctx = (map.image as HTMLCanvasElement).getContext("2d")!;
  const mat = craft({ map, vc: false, rough: 0.5, grain: 0, bump: 0, rim: 0 });
  mat.transparent = true;
  mat.depthWrite = false;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = mat.polygonOffsetUnits = -2;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.receiveShadow = true;
  const draw = (t: string) => {
    now = t;
    if (gone) return;
    paint(ctx);
    map.needsUpdate = true;
  };
  if (typeof document !== "undefined" && document.fonts && !document.fonts.check('800 40px "Baloo 2"', "ầ")) {
    void document.fonts.load('800 40px "Baloo 2"', text + "ầ").then(() => draw(now), () => undefined);
  }
  return { mesh, draw, dispose: () => void (gone = true) };
}
