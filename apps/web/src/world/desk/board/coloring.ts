/**
 * Tô sáp cho bức tranh kết bài: nhiều lượt gạch qua lại, mỗi lượt một hướng và một lực tay, hạt giấy vẫn lộ ra.
 * Vẽ một lần lên canvas của trang giấy; viền do InkPage vẽ đè lên sau.
 */
import { mix, rng, ss } from "../kit";
import { toothData } from "./inkPage";
import type { Pt } from "./strokes";

const GRAIN = 512;

/** Tấm hạt giấy lặp được: chỗ đục là chỗ sáp không bám. */
function grainTile(): HTMLCanvasElement {
  const { data, size } = toothData();
  const el = document.createElement("canvas");
  el.width = el.height = GRAIN;
  const c = el.getContext("2d")!;
  const img = c.createImageData(GRAIN, GRAIN);
  const at = (x: number, y: number, k: number) => data[((y % size) * size + (x % size)) * 4 + k]! / 255;
  for (let y = 0; y < GRAIN; y++) {
    for (let x = 0; x < GRAIN; x++) {
      const h = 0.68 * at(x, y, 0) + 0.32 * at(x >> 1, y >> 1, 0);
      img.data[(y * GRAIN + x) * 4 + 3] = 255 * ss(0.5, 0.72, h);
    }
  }
  c.putImageData(img, 0, 0);
  return el;
}

const shade = (hex: string, by: number) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const to = by > 0 ? [255, 236, 190] : [150, 40, 20];
  const part = [n >> 16, (n >> 8) & 255, n & 255].map((v, i) => Math.round(mix(v, to[i]!, Math.abs(by))));
  return `rgb(${part.join()})`;
};

export class Crayon {
  private readonly layer = document.createElement("canvas");
  private readonly pen: CanvasRenderingContext2D;
  private readonly grain = grainTile();

  /** px: số điểm ảnh của một đơn vị thế giới. */
  constructor(private readonly page: CanvasRenderingContext2D, private readonly px: number) {
    this.layer.width = page.canvas.width;
    this.layer.height = page.canvas.height;
    this.pen = this.layer.getContext("2d")!;
  }

  /** Tô kín một hình. `angle`: hướng gạch chính, radian. */
  fill(shape: readonly Pt[], color: string, angle: number, seed: number): void {
    const { pen: c, px } = this;
    const r = rng(seed);
    const xs = shape.map((p) => p[0]);
    const ys = shape.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const reach = Math.hypot(x1 - x0, y1 - y0) / 2;
    c.clearRect(0, 0, this.layer.width, this.layer.height);
    c.save();
    const outline = new Path2D();
    shape.forEach((p, i) => (i ? outline.lineTo(p[0], p[1]) : outline.moveTo(p[0], p[1])));
    outline.closePath();
    c.clip(outline);
    c.lineCap = c.lineJoin = "round";
    // lớp sáp mỏng lót dưới: giấy vẫn sáng xuyên qua
    c.globalAlpha = 0.36;
    c.fillStyle = shade(color, 0.22);
    c.fillRect(x0, y0, x1 - x0, y1 - y0);

    /** Một lượt gạch qua lại: tay đung đưa quanh khuỷu nên vệt hơi cong, mỗi vệt một lực. */
    const pass = (cx: number, cy: number, half: number, a: number, gap: number, press: number, tone: number) => {
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      const bow = half * 0.12;
      for (let s = -half, side = 1; s < half; s += gap * px * mix(0.8, 1.35, r()), side = -side) {
        const long = Math.sqrt(Math.max(0, half * half - s * s)) * mix(0.9, 1.08, r());
        const lean = gap * px * mix(0.2, 0.7, r()) * side;
        const at = (u: number, off: number): Pt => [cx + dx * u - dy * (s + off), cy + dy * u + dx * (s + off)];
        const [a0, mid, b0] = [at(-long, -lean), at(0, bow), at(long, lean)];
        c.globalAlpha = press * mix(0.55, 1, r());
        c.strokeStyle = shade(color, tone + mix(-0.14, 0.14, r()));
        c.lineWidth = gap * px * mix(0.7, 1.12, r());
        c.beginPath();
        c.moveTo(a0[0], a0[1]);
        c.quadraticCurveTo(mid[0], mid[1], b0[0], b0[1]);
        c.stroke();
      }
    };
    const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2];
    pass(mx, my, reach * 1.05, angle, 0.15, 0.9, 0);
    // tô lại từng mảng, mỗi mảng xoay tay một hướng khác
    const patches = reach / px > 0.8 ? 5 : 1;
    for (let i = 0; i < patches; i++) {
      const t = (i / patches) * Math.PI * 2 + r();
      const far = patches > 1 ? reach * 0.46 : 0;
      pass(mx + Math.cos(t) * far, my + Math.sin(t) * far, reach * mix(0.38, 0.52, r()), angle + mix(0.35, 0.95, r()) * (i % 2 ? -1 : 1), 0.13, 0.62, i % 2 ? 0.05 : -0.1);
    }
    // miết đậm men theo viền cho khỏi lem
    c.globalAlpha = 0.45;
    c.strokeStyle = shade(color, -0.14);
    c.lineWidth = 0.26 * px;
    c.stroke(outline);
    c.restore();
    c.save();
    // sáp không bám vào chỗ lõm của giấy
    c.globalCompositeOperation = "destination-out";
    c.globalAlpha = 0.6;
    c.fillStyle = c.createPattern(this.grain, "repeat")!;
    c.fillRect(0, 0, this.layer.width, this.layer.height);
    c.restore();
    this.page.drawImage(this.layer, 0, 0);
  }

  /** Hình bé xíu tô đặc một màu, viền mảnh (mũi mèo). */
  solid(shape: readonly Pt[], color: string, edge: string): void {
    const c = this.page;
    c.save();
    c.lineJoin = "round";
    c.beginPath();
    shape.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.closePath();
    c.strokeStyle = edge;
    c.lineWidth = 0.15 * this.px;
    c.stroke();
    c.strokeStyle = c.fillStyle = color;
    c.lineWidth = 0.07 * this.px;
    c.stroke();
    c.fill();
    c.restore();
  }
}
