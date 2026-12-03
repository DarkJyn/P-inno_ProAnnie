/**
 * Luật THUẦN của EduKit cho phía server (`@proannie/edukit/rules`): không React, không three.js,
 * nên route handler của Next import thẳng được. App truyền các hàm này vào Illustrator qua config.
 */
import type { VisualPlan } from "@proannie/contracts";
import { canonicalPictureKey, guessPicture } from "./pictures/keys";
import { DIORAMA_FX, DIORAMA_PLACES, DIORAMA_TARGETS, resolveFx, resolvePlace, resolveTarget } from "./diorama/vocab";
import { expandQuiz, expandSteps } from "./diorama/compact";
import { quizOptions, sceneAt } from "./diorama/state";
import { isDioramaKind } from "./kinds";

export { DIORAMA_KINDS, KIND_COMPONENTS, KIND_TO_COMPONENT, isDioramaKind } from "./kinds";
export { guessPicture } from "./pictures/keys";

export interface DioramaVerdict {
  /** false = hình không khớp kế hoạch (lệch số bước): phải dùng hình dự phòng. */
  ok: boolean;
  /** Số khóa lạ (địa hình, hiệu ứng, hiệu ứng sai địa hình, hình). Chỉ để đếm; hình vẫn vẽ được. */
  unknown: number;
  /**
   * Câu đố chạm vào vật: "none" không có; "ok" hỏi được; {answer} = khóa sai (hoặc khác đáp án của kế hoạch)
   * nhưng sửa được thành khóa này; "drop" = không hỏi được trong cảnh (component tự ẩn câu đố, Annie vẫn hỏi
   * bằng lời); "remove" = kế hoạch không có câu đố nên phải gỡ câu đố AI tự thêm.
   */
  quiz: "none" | "ok" | "drop" | "remove" | { answer: string };
  /**
   * Chỉ có khi số bước lệch kế hoạch đúng 1: danh sách bước đã chỉnh cho khớp (thừa thì gộp hai bước cuối,
   * thiếu thì bước cuối diễn lại). Nhờ vậy bé vẫn thấy sa bàn 3D thay vì hình 2D dự phòng.
   */
  steps?: unknown[];
}

const norm = (v: unknown): string =>
  String(v ?? "")
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[.!?。]+$/u, "");

const fxKnown = (t: unknown): boolean =>
  typeof t === "string" &&
  Object.hasOwn(
    DIORAMA_FX,
    t
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_"),
  );

/** Số khóa trong `steps` (dạng thô) mà từ vựng không biết. */
function unknownTokens(raw: unknown): number {
  if (!Array.isArray(raw)) return 0;
  let n = 0;
  for (const item of raw) {
    if (typeof item === "string" || Array.isArray(item)) {
      for (const t of Array.isArray(item) ? item : [item]) if (!fxKnown(t) && canonicalPictureKey(t) === null) n++;
    } else if (item && typeof item === "object") {
      const fx = (item as { fx?: unknown }).fx;
      for (const t of Array.isArray(fx) ? fx : fx === undefined ? [] : [fx]) if (!fxKnown(t)) n++;
    }
  }
  return n;
}

/** Một bước (dạng bất kỳ) → danh sách khóa: hình trước, rồi các hiệu ứng. Nhãn riêng bị bỏ (lấy từ kế hoạch). */
function tokensOf(item: unknown): string[] {
  if (typeof item === "string") return [item];
  if (Array.isArray(item)) return item.filter((t): t is string => typeof t === "string");
  const o = (item ?? {}) as { picture?: unknown; fx?: unknown };
  const fx = Array.isArray(o.fx) ? o.fx : o.fx === undefined ? [] : [o.fx];
  return [o.picture, ...fx].filter((t): t is string => typeof t === "string" && t.trim() !== "");
}

/** Chỉnh số bước cho khớp kế hoạch khi lệch đúng 1; null = không cần chỉnh hoặc không chỉnh được. */
function fitSteps(raw: unknown, want: number): unknown[] | null {
  if (!Array.isArray(raw) || want < 2) return null;
  const items = raw.filter((x) => typeof x === "string" || Array.isArray(x) || (!!x && typeof x === "object"));
  if (items.length === want + 1) return [...items.slice(0, want - 1), [...new Set([...tokensOf(items[want - 1]), ...tokensOf(items[want])])]];
  if (items.length === want - 1 && items.length >= 1) return [...items, tokensOf(items[items.length - 1])];
  return null;
}

/** Kiểm một Diorama (các tham số đã parse) với kế hoạch. Không ném lỗi với dữ liệu méo. */
export function checkDiorama(
  props: { place?: unknown; steps?: unknown; quiz?: unknown },
  plan: { steps?: readonly string[] | null; quiz?: { answer?: string | null } | null },
): DioramaVerdict {
  const place = resolvePlace(props.place);
  const want = plan.steps?.length ?? 0;
  const fixed = fitSteps(props.steps, want);
  const rawSteps = fixed ?? props.steps;
  const steps = expandSteps(rawSteps, plan.steps ?? undefined);
  const ok = steps.length >= 1 && (want < 2 || steps.length === want);

  let unknown = unknownTokens(rawSteps);
  if (typeof props.place !== "string" || !(DIORAMA_PLACES as readonly string[]).includes(props.place.trim().toLowerCase())) unknown++;
  for (const s of steps) unknown += s.fx.length - resolveFx(s.fx, place).length;

  const q = expandQuiz(props.quiz);
  let quiz: DioramaVerdict["quiz"] = "none";
  if (q) {
    const last = sceneAt(place, steps, steps.length);
    const present = (key: string) => quizOptions(last, key).length > 0;
    const own = present(q.answer) ? resolveTarget(q.answer, place) : null;
    // Vật mà đáp án của kế hoạch gọi tên: khớp tên tiếng Việt / khóa, hoặc chữ viết gọn ("Mây" → đám mây).
    const said = norm(plan.quiz?.answer);
    const guess = said ? guessPicture(said) : null;
    const wanted = said
      ? Object.entries(DIORAMA_TARGETS).find(([key, t]) => (norm(t.label) === said || key === said || (guess === key && t.picture === key)) && present(key))?.[0]
      : undefined;
    if (!plan.quiz) quiz = "remove";
    else if (wanted && wanted !== own) quiz = { answer: wanted };
    else quiz = own ? "ok" : "drop";
  }
  return fixed ? { ok, unknown, quiz, steps: fixed } : { ok, unknown, quiz };
}

const oneLine = (v: string, max: number): string => {
  const cps = [...v.replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim()];
  return cps.length <= max ? cps.join("") : cps.slice(0, max - 1).join("").trimEnd() + "…";
};

/** Chuỗi OpenUI Lang: nháy kép, thoát `\` và `"` (đã bỏ ký tự điều khiển). */
const lit = (v: string): string => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/**
 * Hình dự phòng dựng từ chính kế hoạch, cho `cycle` / `process_steps` có từ 2 bước: bản 2D (Cycle / ProcessSteps)
 * với đúng các bước Annie nói, hình của mỗi bước đoán từ chữ. Kind khác trả null (dùng fixture của kind).
 * Nhờ vậy khi AI vẽ hỏng câu "vòng đời của bướm", bé không thấy sa bàn mưa.
 */
export function planFallbackProgram(plan: VisualPlan): string | null {
  const steps = plan.steps ?? [];
  if (!isDioramaKind(plan.kind) || steps.length < 2) return null;
  const items = steps.map((s) => {
    const picture = guessPicture(s);
    return `{label: ${lit(oneLine(s, 60))}${picture ? `, picture: "${picture}"` : ""}}`;
  });
  const icon = guessPicture(plan.topic) ?? steps.map(guessPicture).find((p) => p !== null) ?? "sparkle";
  const main = plan.kind === "cycle" ? "Cycle" : "ProcessSteps";
  return `root = Scene(${lit(oneLine(plan.topic, 40))}, [main], "${icon}")\nmain = ${main}([${items.join(", ")}])`;
}
