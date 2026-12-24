/**
 * Xử lý toolCall từ Gemini Live — thuần, không phụ thuộc SDK runtime.
 * - Luôn trả lời MỌI function call ngay lập tức (kể cả khi args sai) để model không bị treo.
 * - `show_visual`: chuẩn hoá nhẹ (normalizePlanArgs: bỏ phần phụ hỏng thay vì bỏ cả hình) rồi safeParse;
 *   hợp lệ → handler.showVisual(plan, callId); sai (thiếu topic/keyIdea, kind lạ) → không gọi, trả lỗi ngắn.
 * - Tool khai báo NON_BLOCKING; response dùng scheduling WHEN_IDLE. KHÔNG dùng SILENT: gemini-3.8-live gọi tool
 *   rồi kết thúc lượt, SILENT khiến model không bao giờ nói tiếp (đã kiểm chứng với API thật 2026-11-21).
 */
import {
  AGE_BANDS,
  TOOL_FOCUS_STEP,
  TOOL_SHOW_VISUAL,
  VISUAL_KINDS,
  focusStepArgsSchema,
  quizSchema,
  visualPlanSchema,
  type VisualPlan,
} from "@proannie/contracts";

export interface FunctionCallLike {
  id?: string;
  name?: string;
  args?: Record<string, unknown>;
}

export interface ToolCallLike {
  functionCalls?: FunctionCallLike[];
}

export interface FunctionResponseOut {
  id?: string;
  name: string;
  response: Record<string, unknown>;
  scheduling: "WHEN_IDLE";
}

export interface ToolCallHandlers {
  /** `callId` = id của function call (để khớp với `toolCallCancellation`). */
  showVisual(plan: VisualPlan, callId?: string): void;
  focusStep(step: number): void;
}

export function buildToolResponses(
  toolCall: ToolCallLike,
): { responses: FunctionResponseOut[]; effects: ToolEffect[] } {
  const responses: FunctionResponseOut[] = [];
  const effects: ToolEffect[] = [];
  for (const fc of toolCall.functionCalls ?? []) {
    const name = fc.name ?? "";
    const base = { id: fc.id, name, scheduling: "WHEN_IDLE" as const };
    if (name === TOOL_SHOW_VISUAL) {
      const parsed = visualPlanSchema.safeParse(normalizePlanArgs(fc.args));
      if (parsed.success) {
        const plan = parsed.data;
        // Model hay kể tuột hết bài sau tool: nhắc ngay tại đây là ứng dụng sẽ mời từng bước (xem story.ts).
        const next = plan.steps?.length ? "Nói MỘT câu mở đầu ngắn rồi dừng. Chờ tin [Kể bước 1: ...] mới kể." : "Giải thích ngắn gọn rồi dừng. Chờ tin [Hỏi lại: ...] mới đố.";
        responses.push({ ...base, response: { output: { ok: true, next }, scheduling: "WHEN_IDLE" } });
        effects.push({ kind: "showVisual", plan, callId: fc.id });
      } else {
        responses.push({
          ...base,
          response: {
            error: `invalid plan: ${parsed.error.issues.map((i) => i.path.join(".") || "root").join(", ")}`,
            scheduling: "WHEN_IDLE",
          },
        });
      }
    } else if (name === TOOL_FOCUS_STEP) {
      const parsed = focusStepArgsSchema.safeParse(normalizeArgs(fc.args));
      if (parsed.success) {
        const step = parsed.data.step;
        responses.push({ ...base, response: { output: { ok: true }, scheduling: "WHEN_IDLE" } });
        effects.push({ kind: "focusStep", step });
      } else {
        responses.push({ ...base, response: { error: "invalid step", scheduling: "WHEN_IDLE" } });
      }
    } else {
      responses.push({ ...base, response: { error: `unknown tool ${name}`, scheduling: "WHEN_IDLE" } });
    }
  }
  return { responses, effects };
}

export type ToolEffect = { kind: "showVisual"; plan: VisualPlan; callId?: string } | { kind: "focusStep"; step: number };

/**
 * Trả toolResponse TRƯỚC (để model blocking không phải chờ), rồi mới phát sự kiện cho UI.
 * Không bao giờ ném lỗi ra ngoài.
 */
export function handleToolCall(
  toolCall: ToolCallLike,
  handlers: ToolCallHandlers,
  sendToolResponse: (responses: FunctionResponseOut[]) => void,
): void {
  let built: ReturnType<typeof buildToolResponses>;
  try {
    built = buildToolResponses(toolCall);
  } catch (err) {
    console.error("[voice] tool call parse failed", err);
    return;
  }
  if (built.responses.length) {
    try {
      sendToolResponse(built.responses);
    } catch (err) {
      console.error("[voice] sendToolResponse failed", err);
    }
  }
  for (const e of built.effects) {
    try {
      if (e.kind === "showVisual") handlers.showVisual(e.plan, e.callId);
      else handlers.focusStep(e.step);
    } catch (err) {
      console.error("[voice] tool handler threw", err);
    }
  }
}

/** Model đôi khi gửi số dạng chuỗi ("2") hoặc data rỗng dạng null — sửa nhẹ trước khi validate. */
function normalizeArgs(args: Record<string, unknown> | undefined): unknown {
  if (!args || typeof args !== "object") return args;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(args)) {
    if (v === null) continue;
    out[k] = v;
  }
  if (typeof out.step === "string" && /^\d+$/.test(out.step)) out.step = Number(out.step);
  if (typeof out.step === "number" && !Number.isInteger(out.step)) out.step = Math.round(out.step);
  return out;
}

const MAX_STEPS = 5;
const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const trimIfString = (v: unknown) => (typeof v === "string" ? v.trim() : v);
const MAX_CHOICES = 3;

function shortList(v: unknown, max: number): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v
    .map((x) => (typeof x === "number" ? String(x) : typeof x === "string" ? x.trim() : ""))
    .filter(Boolean)
    .slice(0, max);
  return out.length ? out : undefined;
}

/**
 * Plan từ model hay lệch nhẹ; thà hiện hình thiếu phần phụ còn hơn không có hình (all-or-nothing):
 * - topic/keyIdea: trim (rỗng thì vẫn lỗi — đó là phần bắt buộc).
 * - steps: chỉ giữ chuỗi, trim, bỏ bước rỗng, cắt còn 5; không còn bước nào → bỏ steps.
 * - quiz: trim các trường; vẫn sai (kind lạ, thiếu đáp án, không phải object) → bỏ quiz.
 * - things, quiz.choices: giữ chuỗi (số → chuỗi), cắt cho vừa; không còn gì → bỏ riêng trường đó.
 * - data: không phải object thường → bỏ.
 * - ageBand: thiếu/sai → "5-6"; "Lớp 1"/"lop 1" → "lop1".
 * - kind: chỉ sửa hoa/thường và gạch nối/khoảng trắng ("Number-Line" → "number_line"); không đoán nghĩa.
 */
function normalizePlanArgs(args: Record<string, unknown> | undefined): unknown {
  const base = normalizeArgs(args);
  if (!isPlainObject(base)) return base;
  const out: Record<string, unknown> = { ...base };
  out.topic = trimIfString(out.topic);
  out.keyIdea = trimIfString(out.keyIdea);

  if (Array.isArray(out.steps)) {
    const steps = out.steps
      .filter((x): x is string => typeof x === "string")
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, MAX_STEPS);
    if (steps.length) out.steps = steps;
    else delete out.steps;
  } else if (out.steps !== undefined) delete out.steps;

  // tên vật phải là chữ (khác với lựa chọn, có thể là số)
  const things = shortList(Array.isArray(out.things) ? out.things.filter((x) => typeof x === "string") : undefined, MAX_STEPS);
  if (things) out.things = things;
  else delete out.things;

  if (out.quiz !== undefined) {
    const q = isPlainObject(out.quiz)
      ? quizSchema.safeParse({
          question: trimIfString(out.quiz.question),
          kind: typeof out.quiz.kind === "string" ? out.quiz.kind.trim().toLowerCase() : out.quiz.kind,
          answer: typeof out.quiz.answer === "number" ? String(out.quiz.answer) : trimIfString(out.quiz.answer),
          choices: shortList(out.quiz.choices, MAX_CHOICES),
        })
      : null;
    if (q?.success) out.quiz = q.data;
    else delete out.quiz;
  }

  if (out.data !== undefined && !isPlainObject(out.data)) delete out.data;

  out.ageBand = normalizeAgeBand(out.ageBand);
  if (typeof out.kind === "string") {
    const k = out.kind.trim().toLowerCase().replace(/[\s-]+/g, "_");
    if ((VISUAL_KINDS as readonly string[]).includes(k)) out.kind = k;
  }
  return out;
}

function normalizeAgeBand(v: unknown): string {
  if (typeof v === "string") {
    const k = v
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/đ/g, "d")
      .replace(/\s+/g, "");
    if ((AGE_BANDS as readonly string[]).includes(k)) return k;
  }
  return "5-6";
}
