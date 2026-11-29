/**
 * Hai bài mẫu vẽ tay (chế độ mock, dự phòng khi Gemini lỗi, và làm chuẩn chất lượng cho prompt).
 * SVG viết dạng chuỗi giống hệt model trả về, rồi đi qua đúng bộ lọc `sanitizeSvg`, để mock thử luôn đường ống thật.
 * - Xe đạp: lắp ráp, mỗi bước là một hành động của người làm.
 * - Ngôi sao: biến đổi; mọi trạng thái đều có đúng 3 hình theo cùng thứ tự (thân giấy, đuôi, nếp) để morph liền mạch.
 */
import { INK } from "./palette";
import type { RawGuide } from "./schema";

const f = (n: number) => n.toFixed(1);

/** Ống khung: viền mực dày bên dưới + màu bên trên + vệt sáng mảnh. */
function tube(d: string, color: string, w = 9): string {
  return (
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 6}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}

function wheel(cx: number, cy: number): string {
  const spokes = Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 6;
    return `M${f(cx + 50 * Math.cos(a))} ${f(cy + 50 * Math.sin(a))} L${f(cx - 50 * Math.cos(a))} ${f(cy - 50 * Math.sin(a))}`;
  }).join(" ");
  return (
    `<circle cx="${cx}" cy="${cy}" r="58" fill="none" stroke="${INK}" stroke-width="12"/>` +
    `<path d="M${cx + 41} ${cy + 41} A58 58 0 0 1 ${cx - 41} ${cy + 41}" fill="none" stroke="#4A4752" stroke-width="5"/>` +
    `<circle cx="${cx}" cy="${cy}" r="50" fill="none" stroke="#A3ABBD" stroke-width="2.5"/>` +
    `<path d="${spokes}" stroke="#A3ABBD" stroke-width="2" stroke-linecap="round"/>` +
    `<circle cx="${cx}" cy="${cy}" r="9" fill="#D9DEE7" stroke="${INK}" stroke-width="3"/>` +
    `<circle cx="${cx - 3}" cy="${cy - 3}" r="2.5" fill="#FFFFFF" opacity="0.55"/>`
  );
}

const RB = [110, 205]; // trục sau
const FB = [290, 205]; // trục trước
const BB = [192, 210]; // trục giữa
const ST = [172, 118]; // đỉnh ống yên
const HT = [268, 112]; // đỉnh ống đầu

export const BIKE_GUIDE: RawGuide = {
  title: "Lắp một chiếc xe đạp",
  summary: "Từ khung trần tới xe chạy được: bánh sau, bánh trước, ghi đông, yên, xích, bàn đạp rồi kiểm tra.",
  parts: [
    { id: "wheel-back", label: "Bánh sau", enter: "left", svg: wheel(RB[0], RB[1]) },
    { id: "wheel-front", label: "Bánh trước", enter: "right", svg: wheel(FB[0], FB[1]) },
    {
      id: "chain",
      label: "Xích",
      enter: "bottom",
      svg:
        `<path d="M${BB[0]} ${BB[1] - 19} L${RB[0]} ${RB[1] - 10} M${BB[0]} ${BB[1] + 19} L${RB[0]} ${RB[1] + 10}" stroke="${INK}" stroke-width="4.5" stroke-dasharray="5 3" fill="none"/>` +
        `<circle cx="${BB[0]}" cy="${BB[1]}" r="19" fill="#FFD166" stroke="${INK}" stroke-width="4"/>` +
        `<path d="M${BB[0] + 13} ${BB[1] + 13} A19 19 0 0 1 ${BB[0] - 13} ${BB[1] + 13}" fill="none" stroke="#E5B03F" stroke-width="5"/>` +
        `<circle cx="${RB[0]}" cy="${RB[1]}" r="11" fill="#FFD166" stroke="${INK}" stroke-width="3"/>`,
    },
    {
      id: "frame",
      label: "Khung xe",
      enter: "pop",
      svg:
        tube(`M${RB} L${BB} L${ST} Z M${ST} L${HT} L${BB} M${HT} L${FB}`.replace(/,/g, " "), "#E4572E", 9) +
        `<path d="M${ST[0] + 4} ${ST[1] + 10} L${BB[0] - 2} ${BB[1] - 20} M${HT[0] - 10} ${HT[1] + 4} L${ST[0] + 14} ${ST[1] + 4}" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity="0.55"/>`,
    },
    {
      id: "handlebar",
      label: "Ghi đông",
      enter: "top",
      svg: tube(`M${HT[0]} ${HT[1]} L${HT[0] - 4} ${HT[1] - 26}`, "#A3ABBD", 7) + tube(`M${HT[0] - 26} ${HT[1] - 28} L${HT[0] + 12} ${HT[1] - 28} Q${HT[0] + 30} ${HT[1] - 28} ${HT[0] + 32} ${HT[1] - 10}`, "#4A4752", 7),
    },
    {
      id: "seat",
      label: "Yên xe",
      enter: "top",
      svg:
        tube(`M${ST[0]} ${ST[1]} L${ST[0] - 5} ${ST[1] - 22}`, "#A3ABBD", 7) +
        `<path d="M${ST[0] - 36} ${ST[1] - 26} Q${ST[0] - 8} ${ST[1] - 42} ${ST[0] + 26} ${ST[1] - 30} Q${ST[0]} ${ST[1] - 14} ${ST[0] - 36} ${ST[1] - 26} Z" fill="#4A4752" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>` +
        `<path d="M${ST[0] - 24} ${ST[1] - 31} Q${ST[0] - 6} ${ST[1] - 38} ${ST[0] + 10} ${ST[1] - 34}" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity="0.55" fill="none"/>`,
    },
    {
      id: "pedals",
      label: "Bàn đạp",
      enter: "bottom",
      svg:
        tube(`M${BB[0]} ${BB[1]} L${BB[0] + 18} ${BB[1] + 32}`, "#A3ABBD", 6) +
        `<rect x="${BB[0] + 6}" y="${BB[1] + 30}" width="26" height="9" rx="3" fill="#4A4752" stroke="${INK}" stroke-width="3"/>`,
    },
  ],
  steps: [
    { title: "Dựng khung xe lên giá đỡ", detail: "Kẹp ống yên vào giá hoặc nhờ người giữ, sao cho hai rãnh trục chạm đất được.", show: ["frame"], hide: [], focus: [] },
    { title: "Lồng trục bánh sau vào hai rãnh khung", detail: "Bánh răng nhỏ (líp) quay về bên phải xe, đẩy trục vào hết rãnh.", show: ["wheel-back"], hide: [], focus: [] },
    { title: "Siết hai ốc trục bánh sau", detail: "Siết xen kẽ trái phải bằng cờ lê 15 cho bánh nằm giữa khung.", show: [], hide: [], focus: ["wheel-back"], tip: "Nhìn từ phía sau: bánh phải thẳng hàng với ống yên." },
    { title: "Lồng trục bánh trước vào càng trước", detail: "Đĩa phanh (nếu có) quay về bên trái, trục chạm đáy hai càng.", show: ["wheel-front"], hide: [], focus: [] },
    { title: "Gập cần khoá nhanh bánh trước", detail: "Vặn núm đối diện cho vừa chặt rồi gập cần sát càng, để lại dấu hằn nhẹ trên lòng bàn tay.", show: [], hide: [], focus: ["wheel-front"] },
    { title: "Cắm cổ ghi đông vào ống đầu", detail: "Đẩy cổ xuống quá vạch an toàn khắc trên thân cổ.", show: ["handlebar"], hide: [], focus: [] },
    { title: "Xoay ghi đông thẳng với bánh trước", detail: "Kẹp bánh trước giữa hai gối, nhìn từ trên xuống rồi chỉnh cho vuông góc.", show: [], hide: [], focus: ["handlebar", "wheel-front"] },
    { title: "Siết ốc cổ ghi đông", detail: "Dùng lục giác 5–6 mm, siết đến khi xoay ghi đông bằng tay không được.", show: [], hide: [], focus: ["handlebar"] },
    { title: "Cắm cọc yên vào ống yên", detail: "Bôi chút mỡ lên cọc rồi ấn xuống, mũi yên hướng về ghi đông.", show: ["seat"], hide: [], focus: [] },
    { title: "Chỉnh yên cao ngang hông rồi khoá", detail: "Đứng cạnh xe, nâng yên tới xương hông, siết khoá yên.", show: [], hide: [], focus: ["seat"], tip: "Không kéo cọc yên quá vạch giới hạn." },
    { title: "Vắt xích qua đĩa trước và líp sau", detail: "Đặt xích vào líp nhỏ nhất trước, rồi quay ngược đĩa cho xích ăn vào răng.", show: ["chain"], hide: [], focus: [] },
    { title: "Vặn hai bàn đạp vào giò đĩa", detail: "Bàn đạp phải (R) vặn theo chiều kim đồng hồ, bàn đạp trái (L) vặn ngược lại.", show: ["pedals"], hide: [], focus: [] },
    { title: "Bơm lốp và bóp thử phanh", detail: "Bơm tới áp suất ghi trên lốp, bóp phanh rồi đẩy xe: bánh phải đứng im.", show: [], hide: [], focus: ["wheel-back", "wheel-front"] },
  ],
};

/* ------------------------------------------------------------ ngôi sao */

type P = [number, number];
const pts = (a: P[]) => a.map(([x, y]) => `${f(x)},${f(y)}`).join(" ");

/** 10 điểm: 5 đỉnh + 5 trung điểm cạnh (dịch vào theo `dent[i]` ∈ [0,1]) quanh (cx, cy). */
function puffed(cx: number, cy: number, r: number, dent: number[] = [0, 0, 0, 0, 0], rot = -90): P[] {
  const out: P[] = [];
  const mid = r * Math.cos(Math.PI / 5);
  for (let i = 0; i < 10; i++) {
    const a = ((rot + i * 36) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : mid - (mid - r * 0.5) * (dent[(i - 1) / 2] ?? 0);
    out.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return out;
}

const PAPER = "#FFD166";
const PAPER_SHADE = "#E5B03F";
const body = (p: P[]) => `<polygon points="${pts(p)}" fill="${PAPER}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
const tail = (x0: number, x1: number, y = 150, opacity = 1) =>
  `<polygon points="${pts([[x0, y - 12], [x1, y - 12], [x1, y + 12], [x0, y + 12]])}" fill="${PAPER_SHADE}" stroke="${INK}" stroke-width="4" stroke-linejoin="round" opacity="${opacity}"/>`;
const crease = (d: string, dashed = false) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"${dashed ? ' stroke-dasharray="5 4"' : ""}/>`;
const ringPath = (p: P[]) => "M" + p.map(([x, y]) => `${f(x)} ${f(y)}`).join(" L") + " Z";

/** Vòng giấy hình giọt nước quanh (cx, cy) dưới dạng đa giác (đổi được sang ngũ giác khi morph). */
function loop(cx: number, cy: number, r: number, pinch = 0): P[] {
  return Array.from({ length: 10 }, (_, i) => {
    const a = ((i * 36 + 180) * Math.PI) / 180;
    const rr = r * (1 - pinch * Math.max(0, Math.cos(a)));
    return [cx + rr * Math.cos(a) * 1.15, cy + rr * Math.sin(a)] as P;
  });
}

const s = (id: string, label: string, svg: string) => ({ id, label, enter: "pop" as const, svg });

export const STAR_GUIDE: RawGuide = {
  title: "Gấp ngôi sao may mắn bằng giấy",
  summary: "Một dải giấy dài, thắt thành ngũ giác, quấn kín rồi ấn năm cạnh cho phồng.",
  parts: [
    s("dai-giay", "Dải giấy", body([[40, 138], [100, 138], [100, 162], [40, 162]]) + tail(100, 360) + crease("M100 138 L100 162", true)),
    s("uon-vong", "Vòng giấy", body(loop(98, 150, 30, 0.2)) + tail(118, 360) + crease("M84 150 Q92 136 106 140", true)),
    s("luon-nut", "Nút thắt lỏng", body(loop(116, 150, 28, 0.6)) + tail(136, 360) + crease("M100 138 L126 164 M100 162 L124 136")),
    s("ngu-giac", "Ngũ giác có đuôi", body(puffed(122, 150, 30)) + tail(146, 360) + crease(ringPath(puffed(122, 150, 16)), true)),
    s("giau-dau", "Giấu đầu ngắn", body(puffed(124, 150, 31, [0, 0, 0, 0, 0], -80)) + tail(148, 360) + crease("M108 140 L124 150 L112 162")),
    s("quan-1", "Quấn vòng đầu", body(puffed(160, 150, 42)) + tail(192, 340) + crease(ringPath(puffed(160, 150, 24)))),
    s("quan-2", "Quấn nhiều vòng", body(puffed(196, 150, 54)) + tail(236, 300) + crease(ringPath(puffed(196, 150, 32)))),
    s("nhet-duoi", "Ngũ giác kín", body(puffed(200, 150, 58)) + tail(244, 250) + crease(ringPath(puffed(200, 150, 34)))),
    s("an-canh-1", "Ấn cạnh đầu tiên", body(puffed(200, 150, 60, [1, 0, 0, 0, 0])) + tail(236, 240, 140, 0) + crease("M200 150 L246 116")),
    s("ngoi-sao", "Ngôi sao phồng", body(puffed(200, 150, 66, [1, 1, 1, 1, 1])) + tail(236, 240, 140, 0) + crease(ringPath(puffed(200, 150, 26, [1, 1, 1, 1, 1])))),
  ],
  steps: [
    { title: "Cắt một dải giấy dài 30 cm, rộng 1,5 cm", detail: "Dùng giấy màu mỏng; dải càng đều cạnh thì ngôi sao càng đẹp.", show: ["dai-giay"], hide: [], focus: [] },
    { title: "Uốn đầu trái thành một vòng nhỏ", detail: "Cách đầu dải khoảng 3 cm, vòng giấy qua phía sau như bắt đầu thắt nút dây.", show: ["uon-vong"], hide: ["dai-giay"], focus: [] },
    { title: "Luồn đầu ngắn qua vòng", detail: "Đưa đầu ngắn chui qua vòng từ dưới lên, chưa kéo chặt.", show: ["luon-nut"], hide: ["uon-vong"], focus: [] },
    { title: "Kéo nhẹ cho nút phẳng thành ngũ giác", detail: "Kéo hai đầu thật nhẹ và miết phẳng đến khi nút thành hình năm cạnh.", show: ["ngu-giac"], hide: ["luon-nut"], focus: [], tip: "Kéo mạnh giấy sẽ nhăn hoặc rách." },
    { title: "Gập đầu ngắn giấu vào trong ngũ giác", detail: "Nếu đầu ngắn thò ra, xé bớt rồi gập nhét vào lớp giấy.", show: ["giau-dau"], hide: ["ngu-giac"], focus: [] },
    { title: "Gập đuôi dài theo mép ngũ giác", detail: "Lật ngũ giác, gập đuôi ôm sát cạnh kế tiếp, miết nếp thật phẳng.", show: ["quan-1"], hide: ["giau-dau"], focus: [] },
    { title: "Tiếp tục quấn đến khi còn đuôi ngắn", detail: "Mỗi lần gập theo đúng một cạnh, không để giấy lệch khỏi mép.", show: ["quan-2"], hide: ["quan-1"], focus: [] },
    { title: "Nhét đuôi vào khe lớp giấy ngoài", detail: "Gập đuôi còn lại rồi luồn vào khe gần nhất cho kín.", show: ["nhet-duoi"], hide: ["quan-2"], focus: [] },
    { title: "Ấn móng tay vào giữa một cạnh", detail: "Giữ hai đỉnh kề nhau, dùng móng tay ấn lõm giữa cạnh xuống.", show: ["an-canh-1"], hide: ["nhet-duoi"], focus: [] },
    { title: "Ấn lần lượt bốn cạnh còn lại", detail: "Xoay ngôi sao, ấn từng cạnh cho đến khi cả năm cánh phồng đều.", show: ["ngoi-sao"], hide: ["an-canh-1"], focus: [] },
  ],
};

/** Chọn bài mẫu gần nhất với câu hỏi. */
export function matchMockGuide(question: string): RawGuide {
  const q = question.toLowerCase();
  if (/sao|gấp|giấy|origami|star/.test(q)) return STAR_GUIDE;
  return BIKE_GUIDE;
}
