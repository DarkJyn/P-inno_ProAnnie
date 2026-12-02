/**
 * Chương trình Diorama rút gọn → dạng đầy đủ. AI chỉ viết khóa (hiệu ứng, hình, đáp án); nhãn lấy từ kế hoạch
 * (`plan.steps`), hình của thẻ bước lấy từ bảng từ vựng. Hàm thuần, dùng chung cho component và luật phía server.
 *
 * Một bước có thể là:
 * - `["cloud_dark", "rain"]`  các hiệu ứng diễn trong bước;
 * - `"frog"`                  một khóa hình đứng trong cảnh (bước không có hiệu ứng nào hợp);
 * - `["tadpole", "swim"]`     hình + hiệu ứng diễn bằng hình đó (bơi / nổi / chìm);
 * - `{label, picture, fx}`    dạng đầy đủ (nhãn của chính nó thắng nhãn kế hoạch).
 */
import { canonicalPictureKey } from "../pictures/keys";
import { DIORAMA_FX } from "./vocab";

export interface ExpandedStep {
  label: string;
  picture?: string;
  fx: string[];
}

const fxKey = (raw: unknown): string | null => {
  if (typeof raw !== "string") return null;
  const key = raw
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return Object.hasOwn(DIORAMA_FX, key) ? key : null;
};

const text = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** Tách một danh sách khóa thành hiệu ứng (biết tới ở bất kỳ địa hình nào) và khóa hình đầu tiên. */
function split(tokens: readonly unknown[]): { fx: string[]; picture?: string } {
  const fx: string[] = [];
  let picture: string | undefined;
  for (const t of tokens) {
    const f = fxKey(t);
    if (f) {
      if (!fx.includes(f)) fx.push(f);
    } else if (picture === undefined && typeof t === "string") {
      picture = canonicalPictureKey(t) ?? undefined;
    }
  }
  return { fx, picture };
}

export function expandSteps(raw: unknown, planSteps?: readonly string[]): ExpandedStep[] {
  if (!Array.isArray(raw)) return [];
  const out: ExpandedStep[] = [];
  for (const item of raw) {
    let own = "";
    let parts: { fx: string[]; picture?: string };
    if (typeof item === "string") parts = split([item]);
    else if (Array.isArray(item)) parts = split(item);
    else if (item && typeof item === "object") {
      const o = item as { label?: unknown; picture?: unknown; fx?: unknown };
      own = text(o.label);
      parts = split(Array.isArray(o.fx) ? o.fx : [o.fx]);
      // dạng đầy đủ: giữ nguyên khóa hình AI ghi (kể cả bí danh), không ép về khóa chuẩn
      parts.picture = text(o.picture) || undefined;
    } else continue;
    const first = parts.fx[0] ? DIORAMA_FX[parts.fx[0]] : undefined;
    const step: ExpandedStep = { label: own || text(planSteps?.[out.length]) || first?.label || "", fx: parts.fx };
    // hình của thẻ bước: hiệu ứng đầu, trừ khi trùng hình thẻ ngay trước và bước này còn hiệu ứng khác hình
    const prev = out[out.length - 1]?.picture;
    const fresh = parts.fx.map((f) => DIORAMA_FX[f]!.picture).find((p) => p !== prev);
    const picture = parts.picture ?? fresh ?? first?.picture;
    if (picture) step.picture = picture;
    out.push(step);
  }
  return out;
}

/** Câu đố chạm vào vật: chuỗi = khóa đáp án (câu hỏi lấy từ kế hoạch), hoặc dạng đầy đủ {question, answer}. */
export function expandQuiz(raw: unknown, planQuestion?: string): { question: string; answer: string } | null {
  const q = text(planQuestion);
  if (typeof raw === "string") return raw.trim() ? { question: q, answer: raw.trim() } : null;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as { question?: unknown; answer?: unknown };
  const answer = text(o.answer);
  return answer ? { question: text(o.question) || q, answer } : null;
}
