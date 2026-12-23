/** Hình vẽ theo từng nét cho bài "vẽ cùng Annie": mỗi bước thêm một nhóm nét, không nét nào mất đi. */
import { INK } from "./palette";
import type { RawGuide } from "./schema";

const line = (d: string) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
const ring = (cx: number, cy: number, r: number) => line(`M${cx} ${cy - r} A${r} ${r} 0 1 1 ${cx - 0.1} ${cy - r}`);
const dot = (cx: number, cy: number) => `<circle cx="${cx}" cy="${cy}" r="9" fill="${INK}"/>`;

function drawing(title: string, strokes: [id: string, label: string, svg: string][]): RawGuide {
  return {
    title,
    summary: "",
    parts: strokes.map(([id, label, svg]) => ({ id, label, svg, enter: "fade" })),
    steps: strokes.map(([id, label]) => ({ title: label, detail: "", show: [id], hide: [], focus: [] })),
  };
}

export const CAT_GUIDE = drawing("Vẽ con mèo", [
  ["head", "Cái đầu tròn", ring(200, 170, 88)],
  ["ears", "Hai cái tai", line("M132 112 L126 42 L180 82") + line("M220 82 L274 42 L268 112")],
  ["eyes", "Hai mắt", dot(168, 152) + dot(232, 152)],
  ["mouth", "Mũi và miệng", line("M192 178 L208 178 L200 188 Z") + line("M200 188 Q192 210 174 200") + line("M200 188 Q208 210 226 200")],
  ["whiskers", "Râu mèo", line("M148 182 L84 172") + line("M148 200 L88 212") + line("M252 182 L316 172") + line("M252 200 L312 212")],
]);

export const HOUSE_GUIDE = drawing("Vẽ ngôi nhà", [
  ["wall", "Hình vuông", line("M120 130 L260 130 L260 262 L120 262 Z")],
  ["roof", "Mái nhà", line("M100 130 L190 48 L280 130 Z")],
  ["door", "Cái cửa", line("M172 262 L172 192 L208 192 L208 262")],
  ["window", "Cửa sổ", line("M218 154 L246 154 L246 182 L218 182 Z")],
  ["sun", "Mặt trời", ring(336, 66, 24) + line("M336 28 L336 16") + line("M336 104 L336 116") + line("M298 66 L286 66") + line("M374 66 L386 66")],
]);
