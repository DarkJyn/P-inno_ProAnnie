/**
 * Hai bài mẫu vẽ tay (chế độ mock, dự phòng khi Gemini lỗi, và làm chuẩn so sánh chất lượng hình).
 * SVG viết dạng chuỗi giống hệt model trả về, rồi đi qua đúng bộ lọc `sanitizeSvg`, để mock thử luôn đường ống thật.
 */
import type { RawGuide } from "./schema";

const INK = "#2B2B3A";

/** Nét đôi: viền mực dày bên dưới + màu bên trên → giống tranh vẽ tay có viền. */
function bold(d: string, color: string, w = 8): string {
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 5}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function wheel(cx: number, cy: number): string {
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return `<line x1="${cx}" y1="${cy}" x2="${(cx + 52 * Math.cos(a)).toFixed(1)}" y2="${(cy + 52 * Math.sin(a)).toFixed(1)}" stroke="#9AA1B5" stroke-width="2"/>`;
  }).join("");
  return `<g><circle cx="${cx}" cy="${cy}" r="62" fill="none" stroke="${INK}" stroke-width="10"/>` +
    `<circle cx="${cx}" cy="${cy}" r="55" fill="none" stroke="#C9CEDB" stroke-width="3"/>${spokes}` +
    `<circle cx="${cx}" cy="${cy}" r="7" fill="#C9CEDB" stroke="${INK}" stroke-width="3"/></g>`;
}

export const BIKE_GUIDE: RawGuide = {
  title: "Lắp một chiếc xe đạp",
  summary: "Lắp từ khung, rồi bánh, ghi đông, yên và cuối cùng là xích với bàn đạp.",
  parts: [
    { id: "wheel-back", label: "Bánh sau", enter: "left", svg: wheel(110, 210) },
    { id: "wheel-front", label: "Bánh trước", enter: "right", svg: wheel(290, 210) },
    {
      id: "chain",
      label: "Xích & bàn đạp",
      enter: "bottom",
      svg:
        `<path d="M190 197 L110 201 M190 233 L110 219" stroke="${INK}" stroke-width="4" stroke-dasharray="5 3" fill="none"/>` +
        `<circle cx="190" cy="215" r="18" fill="#FFD166" stroke="${INK}" stroke-width="4"/>` +
        `<circle cx="110" cy="210" r="10" fill="#FFD166" stroke="${INK}" stroke-width="3"/>` +
        bold("M190 215 L208 246", "#9AA1B5", 6) +
        `<rect x="196" y="244" width="26" height="9" rx="3" fill="#3A3A4A" stroke="${INK}" stroke-width="3"/>`,
    },
    { id: "frame", label: "Khung xe", enter: "pop", svg: bold("M110 210 L190 215 L170 130 Z M170 130 L270 125 L190 215 M270 125 L290 210", "#E8505B", 9) },
    {
      id: "handlebar",
      label: "Ghi đông",
      enter: "top",
      svg: bold("M270 125 L266 98", "#9AA1B5", 7) + bold("M246 96 L280 96 Q296 96 299 112", "#3A3A4A", 7),
    },
    {
      id: "seat",
      label: "Yên xe",
      enter: "top",
      svg: bold("M170 130 L165 108", "#9AA1B5", 7) + `<path d="M138 104 Q165 90 194 101 Q172 114 138 104 Z" fill="#3A3A4A" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
    },
  ],
  steps: [
    { title: "Đặt khung xe", detail: "Dựng khung lên giá hoặc úp ngược xe, kiểm tra đủ ốc vít đi kèm.", show: ["frame"], hide: [], focus: [] },
    { title: "Lắp bánh sau", detail: "Đưa trục bánh sau vào hai rãnh phía sau khung, siết ốc hai bên đều tay.", show: ["wheel-back"], hide: [], focus: [], tip: "Bánh sau có bánh răng nhỏ nằm bên phải." },
    { title: "Lắp bánh trước", detail: "Lồng trục bánh trước vào càng trước, khoá cần khoá nhanh hoặc siết ốc.", show: ["wheel-front"], hide: [], focus: [] },
    { title: "Gắn ghi đông", detail: "Cắm cổ ghi đông vào ống đầu khung, chỉnh thẳng với bánh trước rồi siết chặt.", show: ["handlebar"], hide: [], focus: [] },
    { title: "Gắn yên xe", detail: "Cắm cọc yên vào ống yên, chỉnh độ cao ngang hông rồi khoá lại.", show: ["seat"], hide: [], focus: [], tip: "Không kéo cọc yên quá vạch giới hạn." },
    { title: "Lắp xích và bàn đạp", detail: "Vắt xích qua đĩa trước và líp sau, vặn bàn đạp trái ngược chiều kim đồng hồ.", show: ["chain"], hide: [], focus: [] },
    { title: "Bơm lốp và kiểm tra", detail: "Bơm lốp đủ căng, bóp thử phanh, quay bánh xem có cọ vào khung không.", show: [], hide: [], focus: ["wheel-back", "wheel-front"] },
  ],
};

/** Điểm của ngũ giác/ngôi sao quanh (cx, cy). */
function poly(cx: number, cy: number, r: number, n = 5, inner?: number, rot = -90): string {
  const pts: string[] = [];
  const count = inner ? n * 2 : n;
  for (let i = 0; i < count; i++) {
    const rr = inner && i % 2 === 1 ? inner : r;
    const a = ((rot + (i * 360) / count) * Math.PI) / 180;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}

const PAPER = "#FFB86B";
const PAPER_DARK = "#F2994A";
const strip = (x: number, w: number) => `<rect x="${x}" y="136" width="${w}" height="28" rx="3" fill="${PAPER}" stroke="${INK}" stroke-width="4"/>`;
const fold = (cx: number, r: number) =>
  `<polygon points="${poly(cx, 150, r)}" fill="${PAPER_DARK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
  `<polygon points="${poly(cx, 150, r * 0.55)}" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="4 3"/>`;

export const STAR_GUIDE: RawGuide = {
  title: "Gấp ngôi sao may mắn bằng giấy",
  summary: "Từ một dải giấy dài: thắt nút, quấn thành ngũ giác, rồi bóp năm cạnh cho phồng.",
  parts: [
    { id: "strip", label: "Dải giấy", enter: "left", svg: strip(40, 320) },
    { id: "knot", label: "Nút thắt lỏng", enter: "pop", svg: strip(92, 268) + `<path d="M48 150 Q60 112 92 136 Q110 160 80 168 Q52 172 48 150 Z" fill="${PAPER_DARK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` },
    { id: "pentagon", label: "Ngũ giác có đuôi", enter: "pop", svg: strip(130, 230) + fold(110, 30) },
    { id: "wrap", label: "Quấn quanh ngũ giác", enter: "pop", svg: strip(200, 110) + fold(170, 46) },
    { id: "flat", label: "Ngũ giác phẳng", enter: "pop", svg: fold(200, 56) },
    {
      id: "star",
      label: "Ngôi sao phồng",
      enter: "pop",
      svg:
        `<polygon points="${poly(200, 152, 92, 5, 44)}" fill="#FFD166" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>` +
        `<polygon points="${poly(200, 152, 54, 5, 26)}" fill="#FFE29A" stroke="none"/>` +
        `<circle cx="178" cy="122" r="7" fill="#FFFFFF" opacity="0.8"/>`,
    },
  ],
  steps: [
    { title: "Chuẩn bị dải giấy", detail: "Cắt một dải giấy dài khoảng 30 cm, rộng 1–1,5 cm.", show: ["strip"], hide: [], focus: [] },
    { title: "Thắt một nút lỏng", detail: "Uốn một đầu dải giấy thành vòng rồi luồn đầu ngắn qua, như thắt nút dây.", show: ["knot"], hide: ["strip"], focus: [] },
    { title: "Kéo nút thành ngũ giác", detail: "Kéo nhẹ cho nút phẳng thành hình năm cạnh, gấp đầu ngắn giấu vào trong.", show: ["pentagon"], hide: ["knot"], focus: [], tip: "Kéo nhẹ tay, kéo mạnh giấy sẽ rách." },
    { title: "Quấn đuôi quanh ngũ giác", detail: "Gập phần đuôi dài theo mép ngũ giác, quấn vòng này sang vòng khác.", show: ["wrap"], hide: ["pentagon"], focus: [] },
    { title: "Nhét phần đuôi còn lại", detail: "Khi đuôi còn ngắn, nhét gọn vào khe của lớp giấy cuối cùng.", show: ["flat"], hide: ["wrap"], focus: [] },
    { title: "Bóp phồng ngôi sao", detail: "Dùng móng tay ấn nhẹ vào giữa từng cạnh, năm cạnh lõm vào và ngôi sao phồng lên.", show: ["star"], hide: ["flat"], focus: [] },
  ],
};

/** Chọn bài mẫu gần nhất với câu hỏi. */
export function matchMockGuide(question: string): RawGuide {
  const q = question.toLowerCase();
  if (/sao|gấp|giấy|origami|star/.test(q)) return STAR_GUIDE;
  return BIKE_GUIDE;
}
