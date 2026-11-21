/**
 * Xử lý toolCall từ Gemini Live — thuần, không phụ thuộc SDK runtime.
 * - Luôn trả lời MỌI function call ngay lập tức (kể cả khi args sai) để model không bị treo.
 * - `show_visual`: safeParse; hợp lệ → handler.showVisual(plan); sai → không gọi, trả lỗi ngắn.
 * - Tool đã khai báo NON_BLOCKING → response kèm scheduling SILENT: model ghi nhận, không nói về nó.
 */
import {
  TOOL_FOCUS_STEP,
  TOOL_SHOW_VISUAL,
  focusStepArgsSchema,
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
  scheduling: "SILENT";
}

export interface ToolCallHandlers {
  showVisual(plan: VisualPlan): void;
  focusStep(step: number): void;
}

export function buildToolResponses(
  toolCall: ToolCallLike,
): { responses: FunctionResponseOut[]; effects: ToolEffect[] } {
  const responses: FunctionResponseOut[] = [];
  const effects: ToolEffect[] = [];
  for (const fc of toolCall.functionCalls ?? []) {
    const name = fc.name ?? "";
    const base = { id: fc.id, name, scheduling: "SILENT" as const };
    if (name === TOOL_SHOW_VISUAL) {
      const parsed = visualPlanSchema.safeParse(normalizeArgs(fc.args));
      if (parsed.success) {
        const plan = parsed.data;
        responses.push({ ...base, response: { output: { ok: true }, scheduling: "SILENT" } });
        effects.push({ kind: "showVisual", plan });
      } else {
        responses.push({
          ...base,
          response: {
            error: `invalid plan: ${parsed.error.issues.map((i) => i.path.join(".") || "root").join(", ")}`,
            scheduling: "SILENT",
          },
        });
      }
    } else if (name === TOOL_FOCUS_STEP) {
      const parsed = focusStepArgsSchema.safeParse(normalizeArgs(fc.args));
      if (parsed.success) {
        const step = parsed.data.step;
        responses.push({ ...base, response: { output: { ok: true }, scheduling: "SILENT" } });
        effects.push({ kind: "focusStep", step });
      } else {
        responses.push({ ...base, response: { error: "invalid step", scheduling: "SILENT" } });
      }
    } else {
      responses.push({ ...base, response: { error: `unknown tool ${name}`, scheduling: "SILENT" } });
    }
  }
  return { responses, effects };
}

export type ToolEffect = { kind: "showVisual"; plan: VisualPlan } | { kind: "focusStep"; step: number };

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
      if (e.kind === "showVisual") handlers.showVisual(e.plan);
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
