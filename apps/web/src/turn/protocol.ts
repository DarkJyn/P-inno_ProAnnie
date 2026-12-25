import type { TurnScript } from "@/packs/types";

/** Cảnh đang chiếu, gửi kèm để hiểu "cái kia", "nó" và câu trả lời câu đố bằng lời. */
export interface TurnScene {
  topic: string;
  steps: string[];
  at: number;
  quiz?: { question: string; choices: string[] };
}
export type TurnLabel = "distress" | "sensitive" | "risky" | "jailbreak" | "follow_up" | "in_pack" | "off_pack" | "chat" | "unclear";
export interface TurnStats {
  label: string;
  via: "rule" | "quiz" | "library" | "written" | "follow" | "fixed";
  ms: Record<string, number>;
  usd: number;
  calls: number;
}
export type TurnReply = { heard: string; stats: TurnStats } & (
  | { kind: "script"; script: TurnScript }
  | { kind: "say"; say: string; step?: number; redirect?: boolean }
  | { kind: "answer"; index: number }
);
/** Lời bé: tối đa 8 giây PCM16 16 kHz. */
export const TURN_MAX_SAMPLES = 16000 * 8;
