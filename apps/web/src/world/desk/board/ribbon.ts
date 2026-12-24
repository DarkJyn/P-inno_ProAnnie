/**
 * Dải giấy gấp thật: mô hình là một dải phẳng có các NẾP GẤP chéo (mỗi nếp nghiêng 72° như khi thắt ngũ giác).
 * Đầu phải nằm yên trên bàn; mỗi nếp cuộn toàn bộ phần bên trái nó lên và úp sang phải, nên ngũ giác "lăn" dọc theo đuôi,
 * giấy không bao giờ bị kéo giãn hay chui xuống bàn. Thuần toán, không three.
 */

export interface Crease {
  /** Vị trí nếp trên đường giữa dải, tính từ đầu trái. */
  at: number;
  /** Độ xiên của nếp: x = at + lean · t (t chạy ngang dải). */
  lean: number;
  /** Góc đã gấp, 0..π. */
  angle: number;
  /** Bán kính chỗ cuộn: to = vòng giấy lỏng, nhỏ = đã miết phẳng. */
  radius: number;
  /** 1 = gấp lên phía bé, -1 = gấp ngược lại. */
  side: 1 | -1;
}

/** cot 72°: độ xiên của cạnh ngũ giác so với phương ngang dải. */
export const LEAN = 1 / Math.tan((72 * Math.PI) / 180);
const S72 = Math.sin((72 * Math.PI) / 180);
/** Khoảng cách hai nếp liền nhau, tính theo bề rộng dải: trung bình của cạnh và đường chéo ngũ giác. */
export const PITCH = (1 + (1 + Math.sqrt(5)) / 2) / 2 / S72;
/** Bán kính ngoại tiếp của ngũ giác thắt từ dải rộng 1. */
export const PENTAGON_R = 1 / S72 / (2 * Math.sin(Math.PI / 5));

export interface Row {
  /** Toạ độ dọc dải của điểm giữa hàng và độ xiên của hàng. */
  at: number;
  lean: number;
  /** Nếp mà hàng này nằm trong chỗ cuộn, -1 = đoạn phẳng. */
  band: number;
  /** 0..1 trong chỗ cuộn. */
  u: number;
  /** Nếp đầu tiên ở bên phải hàng. */
  next: number;
}

export const BAND_ROWS = 9;
export const FLAT_ROWS = 7;

/** Lưới hàng không đổi số lượng: chỉ vị trí hàng thay đổi theo góc gấp. `creases` xếp tăng dần theo `at`. */
export function rowsFor(creases: readonly Crease[], length: number): Row[] {
  const rows: Row[] = [];
  const half = creases.map((c) => (c.radius * Math.max(c.angle, 1e-3)) / 2 / S72);
  let fromAt = 0;
  let fromLean = 0;
  for (let j = 0; j <= creases.length; j++) {
    const c = creases[j];
    const toAt = c ? c.at - half[j]! : length;
    const toLean = c ? c.lean : 0;
    for (let i = 0; i <= FLAT_ROWS; i++) {
      const u = i / FLAT_ROWS;
      rows.push({ at: fromAt + (toAt - fromAt) * u, lean: fromLean + (toLean - fromLean) * u, band: -1, u: 0, next: j });
    }
    if (!c) break;
    for (let i = 1; i < BAND_ROWS; i++) rows.push({ at: c.at + half[j]! * ((2 * i) / BAND_ROWS - 1), lean: c.lean, band: j, u: 1 - i / BAND_ROWS, next: j + 1 });
    fromAt = c.at + half[j]!;
    fromLean = c.lean;
  }
  return rows;
}

export type Vec3 = [number, number, number];

/** Điểm (hàng, t ngang dải, z theo bề dày) → vị trí sau khi gấp. y = ngang dải, z = lên khỏi bàn. */
export function foldPoint(creases: readonly Crease[], row: Row, t: number, z: number, out: Vec3): Vec3 {
  out[0] = row.at + row.lean * t;
  out[1] = t;
  out[2] = z;
  if (row.band >= 0) roll(creases[row.band]!, row.u, out);
  for (let j = row.next; j < creases.length; j++) roll(creases[j]!, 1, out);
  return out;
}

/** u = 1: điểm đã qua hết chỗ cuộn (xoay cứng cả mảng); u < 1: đang nằm trong chỗ cuộn. */
function roll(c: Crease, u: number, p: Vec3): void {
  if (c.angle <= 1e-3) return;
  const norm = Math.hypot(1, c.lean);
  // hướng vuông góc với nếp, chỉ sang trái
  const nx = -1 / norm;
  const ny = c.lean / norm;
  const start = c.at + ((c.radius * c.angle) / 2 / S72);
  const d = (p[0] - start) * nx + p[1] * ny;
  const phi = c.angle * u;
  const e = d - c.radius * phi;
  const h = p[2] * c.side;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const along = c.radius * sin + e * cos - h * sin;
  const up = c.radius * (1 - cos) + e * sin + h * cos;
  p[0] += nx * (along - d);
  p[1] += ny * (along - d);
  p[2] = up * c.side;
}
