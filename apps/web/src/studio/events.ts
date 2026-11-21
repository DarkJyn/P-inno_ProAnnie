/** Hợp đồng SSE của POST /api/studio (dùng chung client + server). */
import type { AgeBand, VisualPlan } from "@proannie/contracts";

export type StudioSource = "gemini" | "mock";

export type StudioEvent =
  /** Nguồn trả lời; `fallback` = Gemini lỗi nên chuyển sang kịch bản mẫu. */
  | { t: "meta"; source: StudioSource; model: string; fallback?: boolean }
  /** Lời giải thích của Annie, từng mẩu chữ. */
  | { t: "text"; d: string }
  /** Kế hoạch hình (VisualPlan) hoặc null khi câu hỏi không cần hình. */
  | { t: "plan"; plan: VisualPlan | null }
  /** Từng mẩu OpenUI Lang của hình. */
  | { t: "ui"; d: string }
  | { t: "done" }
  | { t: "error"; message: string };

export interface StudioRequest {
  question: string;
  ageBand: AgeBand;
}

export const STUDIO_URL = "/api/studio";
export const MAX_QUESTION_CHARS = 200;
