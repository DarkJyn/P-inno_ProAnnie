/**
 * Mô hình dữ liệu của /howto: một tutorial ngoài đời = các bộ phận SVG (vẽ ở vị trí cuối cùng) + các bước
 * cộng dồn hiện / ẩn bộ phận. Lắp ráp chỉ cần `show`; biến đổi hình dạng (gấp giấy) = `hide` trạng thái cũ + `show` cái mới.
 */
import { z } from "zod";

export const HOWTO_VIEWBOX = { w: 400, h: 300 } as const;
export const MAX_HOWTO_QUESTION = 200;
export const MAX_PARTS = 20;
export const MAX_STEPS = 14;

export const ENTER_KINDS = ["top", "bottom", "left", "right", "pop", "fade"] as const;
export type EnterKind = (typeof ENTER_KINDS)[number];

/** Cây SVG đã lọc an toàn (server dựng từ chuỗi SVG của model, client dựng lại bằng React). */
export type SvgNode = { tag: string; attrs: Record<string, string>; children?: SvgNode[]; text?: string };

/** id do model đặt → kebab-case ascii (bỏ dấu, gạch dưới/khoảng trắng thành "-"). Dùng chung cho parts và steps. */
export function normId(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

/** Chuỗi model viết: quá dài thì cắt, không loại cả bài. */
const clip = (n: number) => z.string().trim().transform((s) => s.slice(0, n));
const ids = z
  .array(z.string())
  .default([])
  .transform((a) => a.map(normId).filter(Boolean).slice(0, MAX_PARTS));

/** Bản model trả về (svg là chuỗi, chưa lọc). Khoan dung: cắt bớt thay vì từ chối. */
export const rawGuideSchema = z.object({
  title: clip(80).pipe(z.string().min(1)),
  summary: clip(240).default(""),
  parts: z
    .array(
      z.object({
        id: z.string().transform(normId).pipe(z.string().min(1)),
        label: clip(40).pipe(z.string().min(1)),
        svg: z.string().min(1).transform((s) => s.slice(0, 8000)),
        enter: z.enum(ENTER_KINDS).catch("fade").default("fade"),
      }),
    )
    .min(1)
    .transform((a) => a.slice(0, MAX_PARTS)),
  steps: z
    .array(
      z.object({
        // model hay tự thêm "Bước 2:" — giao diện đã đánh số
        title: clip(80)
          .transform((t) => t.replace(/^(bước|step)\s*\d+\s*[:.\-–)]?\s*/i, "").slice(0, 70))
          .pipe(z.string().min(1)),
        detail: clip(280).default(""),
        show: ids,
        hide: ids,
        focus: ids,
        tip: clip(140).optional(),
      }),
    )
    .min(2)
    .transform((a) => a.slice(0, MAX_STEPS)),
});
export type RawGuide = z.infer<typeof rawGuideSchema>;

export interface HowtoPart {
  id: string;
  label: string;
  enter: EnterKind;
  nodes: SvgNode[];
}
export interface HowtoStep {
  title: string;
  detail: string;
  show: string[];
  hide: string[];
  focus: string[];
  tip?: string;
}
export interface HowtoGuide {
  title: string;
  summary: string;
  parts: HowtoPart[];
  steps: HowtoStep[];
}

export type HowtoResponse = {
  source: "gemini" | "mock";
  model: string;
  /** true khi Gemini lỗi và đã chuyển sang bài mẫu. */
  fallback?: boolean;
  guide: HowtoGuide;
};

/** Trạng thái hiển thị của từng bộ phận tại một bước. */
export type PartState = "ghost" | "done" | "new" | "focus" | "gone";

/**
 * Tập bộ phận hiển thị sau bước `k` (0-based), cộng dồn show − hide.
 * `k = -1` → trước bước đầu (không có gì). Không phụ thuộc DOM, dùng chung cho test.
 */
export function visibleAt(guide: Pick<HowtoGuide, "steps">, k: number): Set<string> {
  const vis = new Set<string>();
  for (let i = 0; i <= k && i < guide.steps.length; i++) {
    for (const id of guide.steps[i].hide) vis.delete(id);
    for (const id of guide.steps[i].show) vis.add(id);
  }
  return vis;
}

/** Những bộ phận từng xuất hiện ở bất kỳ bước nào (để vẽ bóng mờ chỗ sắp lắp). */
export function everShown(guide: Pick<HowtoGuide, "steps">): Set<string> {
  return new Set(guide.steps.flatMap((s) => s.show));
}

export function partStates(guide: HowtoGuide, k: number): Map<string, PartState> {
  const now = visibleAt(guide, k);
  const step = guide.steps[k];
  const isNew = new Set(step?.show ?? []);
  const focus = new Set(step?.focus.length ? step.focus : (step?.show ?? []));
  // "bóng mờ" chỉ cho bộ phận sẽ còn lại ở thành phẩm (lắp ráp); trạng thái trung gian của gấp giấy thì không.
  const final = visibleAt(guide, guide.steps.length - 1);
  const out = new Map<string, PartState>();
  for (const p of guide.parts) {
    if (now.has(p.id)) out.set(p.id, isNew.has(p.id) ? "new" : focus.has(p.id) ? "focus" : "done");
    else out.set(p.id, final.has(p.id) ? "ghost" : "gone");
  }
  return out;
}

/**
 * Làm sạch tham chiếu: bỏ id không tồn tại, bước rỗng hoàn toàn vẫn giữ (bước thao tác không thêm hình).
 * Trả null nếu không bước nào hiện được bộ phận nào.
 */
export function normalizeSteps<T extends { id: string }>(parts: T[], steps: HowtoStep[]): HowtoStep[] | null {
  const ids = new Set(parts.map((p) => p.id));
  const keep = (a: string[]) => [...new Set(a.filter((id) => ids.has(id)))];
  const out = steps.map((s) => ({ ...s, show: keep(s.show), hide: keep(s.hide), focus: keep(s.focus) }));
  return out.some((s) => s.show.length > 0) ? out : null;
}

/**
 * Cặp biến hình của bước `k`: bộ phận bị ẩn thứ i (đang hiện ở bước trước) ↔ bộ phận mới thứ i.
 * Gấp giấy: ẩn "trạng thái cũ" + hiện "trạng thái mới" → biến hình liên tục thay vì đổi ảnh.
 */
export function morphPairs(guide: Pick<HowtoGuide, "steps">, k: number): [string, string][] {
  const step = guide.steps[k];
  if (!step) return [];
  const prev = visibleAt(guide, k - 1);
  const out = step.hide.filter((id) => prev.has(id));
  return out.slice(0, step.show.length).map((id, i) => [id, step.show[i]]);
}
