import { z } from "zod";
import { AGE_BANDS } from "./ageBand";

/** 17 dạng hình chính của EduKit (spec §5.2 + v3: ghép vần, phân loại, đo, biểu đồ tranh, chuỗi thức ăn). */
export const VISUAL_KINDS = [
  "counting",
  "number_line",
  "part_whole",
  "equal_groups",
  "fraction",
  "process_steps",
  "cycle",
  "labeled_scene",
  "compare",
  "timeline",
  "clock",
  "shapes",
  "phonics",
  "sorting",
  "measure",
  "pictograph",
  "food_chain",
] as const;
export type VisualKind = (typeof VISUAL_KINDS)[number];

export { AGE_BANDS, type AgeBand } from "./ageBand";
export * from "./lesson";

export const QUIZ_KINDS = ["choose", "count", "order", "match"] as const;
export type QuizKind = (typeof QUIZ_KINDS)[number];

export const quizSchema = z.object({
  question: z.string().min(1),
  kind: z.enum(QUIZ_KINDS),
  answer: z.string().min(1),
  /** Các lựa chọn để bé chạm, gồm cả đáp án. */
  choices: z.array(z.string().min(1)).max(3).optional(),
});

export const visualPlanSchema = z.object({
  topic: z.string().min(1),
  ageBand: z.enum(AGE_BANDS),
  kind: z.enum(VISUAL_KINDS),
  keyIdea: z.string().min(1),
  steps: z.array(z.string().min(1)).min(1).max(5).optional(),
  data: z.record(z.string(), z.unknown()).optional(),
  quiz: quizSchema.optional(),
  /** Tên vật bằng tiếng Việt, theo đúng thứ tự các bước. */
  things: z.array(z.string().min(1)).max(5).optional(),
});
export type VisualPlan = z.infer<typeof visualPlanSchema>;

export const focusStepArgsSchema = z.object({ step: z.number().int().min(1) });
export type FocusStepArgs = z.infer<typeof focusStepArgsSchema>;

/** Sự kiện SSE của POST /api/illustrate. */
export type IllustrateEvent = { delta: string } | { done: true } | { error: string };

/** Phản hồi GET /api/live-token. */
export type LiveTokenResponse =
  | { mock: false; token: string; model: string; expiresAt: string }
  | { mock: true };

/** Tên tool mà Gemini Live được khai báo. */
export const TOOL_SHOW_VISUAL = "show_visual";
export const TOOL_FOCUS_STEP = "focus_step";

/**
 * Khai báo function cho Gemini Live (định dạng OpenAPI-subset của Gemini).
 * Lớp voice chuyển thẳng mảng này vào `tools: [{ functionDeclarations }]`.
 */
export const liveFunctionDeclarations = [
  {
    name: TOOL_SHOW_VISUAL,
    description:
      "Hiển thị hình minh họa cho câu trả lời. LUÔN gọi ngay đầu mỗi lượt giải thích, trước khi nói dài.",
    parameters: {
      type: "OBJECT",
      properties: {
        topic: { type: "STRING", description: "Câu hỏi hoặc chủ đề của bé" },
        ageBand: { type: "STRING", enum: [...AGE_BANDS] },
        kind: { type: "STRING", enum: [...VISUAL_KINDS], description: "Dạng hình chính" },
        keyIdea: { type: "STRING", description: "Một câu ý chính, lời lẽ trẻ em" },
        steps: { type: "ARRAY", items: { type: "STRING" }, description: "2-5 bước nếu có" },
        things: { type: "ARRAY", items: { type: "STRING" }, description: "Tên vật, đúng thứ tự steps" },
        data: {
          type: "OBJECT",
          description:
            "counting/number_line {a,b,op}; part_whole {whole,parts}; equal_groups {groups,each}; fraction {parts,shaded}; clock {hour,minute}; sorting {groups:[[tên vật]]}; phonics {parts,tone,word}; timeline {count}",
        },
        quiz: {
          type: "OBJECT",
          properties: {
            question: { type: "STRING" },
            kind: { type: "STRING", enum: [...QUIZ_KINDS] },
            answer: { type: "STRING" },
            choices: { type: "ARRAY", items: { type: "STRING" }, description: "2-3 lựa chọn, gồm đáp án" },
          },
          required: ["question", "kind", "answer"],
        },
      },
      required: ["topic", "ageBand", "kind", "keyIdea"],
    },
  },
  {
    name: TOOL_FOCUS_STEP,
    description: "Làm nổi bật bước thứ n trên hình trong lúc đang giải thích bước đó.",
    parameters: {
      type: "OBJECT",
      properties: { step: { type: "INTEGER", description: "Bắt đầu từ 1" } },
      required: ["step"],
    },
  },
] as const;

/** Tin nhắn text gửi ngược vào Live khi bé chạm đáp án quiz. */
export function quizResultMessage(choice: string, correct: boolean): string {
  return `[Bé chọn: ${choice} — ${correct ? "đúng" : "sai"}]`;
}
