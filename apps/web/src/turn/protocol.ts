import type { TurnScript } from "@/packs/types";

/** Cảnh đang chiếu, gửi kèm để hiểu "cái kia", "nó" và câu trả lời câu đố bằng lời. */
export interface TurnScene {
  topic: string;
  steps: string[];
  at: number;
  quiz?: { question: string; choices: string[] };
}
/** Số đo một lượt. Không bao giờ chứa lời bé hay lời Annie. */
export interface TurnStats {
  /** Nhãn an toàn, hoặc "quiz", "error". */
  label: string;
  via: "rule" | "quiz" | "library" | "fact" | "written" | "short" | "follow" | "fixed";
  topic?: string;
  by?: string;
  /** Vì sao không có cảnh: thiếu mô hình, thiếu dữ liệu, hay cảnh soạn ra không đạt. */
  gap?: "missing" | "no_data" | "stage";
  retried?: boolean;
  /** Lời AI không đạt nên Annie đọc thẳng sự thật của gói. */
  plain?: boolean;
  ms: Record<string, number>;
  usd: number;
  calls: number;
}
export type TurnReply = { heard: string; stats: TurnStats } & (
  | { kind: "script"; script: TurnScript }
  | { kind: "say"; say: string; step?: number; redirect?: boolean }
  /** Một hai câu không kèm hình. question: điều bé hỏi, đã viết đầy đủ. */
  | { kind: "short"; question: string; say: string }
  | { kind: "answer"; index: number }
);
/** Lời bé: tối đa 8 giây PCM16 16 kHz. */
export const TURN_MAX_SAMPLES = 16000 * 8;
