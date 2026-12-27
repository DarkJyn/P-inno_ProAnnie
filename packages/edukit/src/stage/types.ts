/**
 * StageScript: lời dàn dựng một câu trả lời trên bàn học 3D. Dữ liệu thuần, không React / three / OpenUI.
 * compileStage(plan) sinh ra nó ngay trên máy bé, không gọi AI. Xem docs/research/2026-12-24-stage-script-architecture.md.
 */
import type { VisualKind } from "@proannie/contracts";
import type { DioramaPlace } from "../diorama/vocab";

/** Khóa chuẩn trong PICTURE_CATEGORIES. */
export type PropKey = string;

/** Một nhịp = một bước Annie nói. focus_step(n) → beats[n - 1]. */
export interface Beat {
  /** Chỉ số phần tử được diễn / làm nổi trong nhịp này. */
  items: number[];
  /** Chỉ cho sân khấu "nature": khóa DIORAMA_FX đã lọc theo place. */
  fx?: string[];
  /** Chỉ cho "nature": vật diễn (nòng nọc bơi, lá nổi). */
  prop?: PropKey;
}

export interface StageChoice {
  /** Chữ gửi về Annie qua quizResultMessage. */
  label: string;
  correct: boolean;
  /** Đúng MỘT trong bốn trường sau. */
  prop?: PropKey;
  /** Khối số kèm từng ấy chấm để đếm. */
  number?: number;
  /** Khối chữ (chỉ phonics). */
  glyph?: string;
  /** Khóa DIORAMA_TARGETS: vật có sẵn trong cảnh. */
  target?: string;
}

export interface StageQuiz {
  question: string;
  /** scene: chạm vật trong cảnh; props: 2–3 vật đặt trước mặt; voice: chỉ trả lời bằng lời (choices rỗng). */
  mode: "scene" | "props" | "voice";
  choices: StageChoice[];
}

/** Phần phải đoán hoặc bỏ; chỉ để đếm, không chứa lời bé. */
export type Gap = "item" | "numbers" | "beat_prop" | "choices" | "parts" | "bad_math";

export interface StageBase {
  v: 1;
  kind: VisualKind;
  /** ≥ 1 phần tử. */
  beats: Beat[];
  quiz: StageQuiz | null;
  gaps: Gap[];
}

export interface GroupsStage {
  stage: "groups";
  layout: "mats" | "split" | "stacks" | "baskets";
  groups: { prop: PropKey; count: number; items?: PropKey[] }[];
  /** > 0: số vật được lấy đi (phép trừ). */
  takeAway: number;
}
export interface TrailStage {
  stage: "trail";
  loop: boolean;
  nodes: { prop: PropKey | null; number?: number }[];
  hop?: { from: number; to: number };
}
export interface NatureStage {
  stage: "nature";
  place: DioramaPlace;
  loop: boolean;
}
export type CompareBy = "weight" | "speed" | "height" | "length";
export interface LineupStage {
  stage: "lineup";
  /** So sánh có số liệu: chọn cách diễn (bập bênh, chạy đua, cột vạch, thước). Không có = hai bục như thường. */
  by?: CompareBy;
  /** units 0 = cỡ tự nhiên của vật. amount: số đo thật, có khi `by` có. */
  items: { prop: PropKey; units: number; amount?: number }[];
}
export interface HeroStage {
  stage: "hero";
  hero:
    | { type: "clock"; hour: number; minute: number }
    | { type: "cake"; parts: number; taken: number }
    | { type: "shapes"; shapes: PropKey[] }
    | { type: "thing"; prop: PropKey; parts: PropKey[] };
}
export interface BlocksStage {
  stage: "blocks";
  parts: string[];
  tone: string | null;
  word: string;
  prop: PropKey | null;
}

export type StageScript = StageBase & (GroupsStage | TrailStage | NatureStage | LineupStage | HeroStage | BlocksStage);
