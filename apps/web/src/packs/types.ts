/** Hợp đồng của một gói chủ đề. Máy chủ cũng nhập file này nên chỉ `import type` phần 3D. */
import type { VisualPlan } from "@proannie/contracts";
import type { DeskItem, Materials } from "@/world/desk/homeProps";
import type { Sculptor } from "@/world/desk/props/types";
import type { DeskLayout, DeskSetFactory } from "@/world/desk/set";
import type { DeskShot } from "@/world/desk/types";

export type PackId = string;

/** Kịch bản trọn một câu trả lời: segments[i] nói đúng về plan.steps[i]. */
export interface TurnScript {
  opener: string;
  segments: string[];
  plan: VisualPlan;
  praise: string;
  hint: string;
}
/** prop: món trong góc gói, khóa của makeProp. */
export interface PackLesson extends TurnScript {
  prop: string;
}
export interface GameRound {
  question: string;
  choices: string[];
  answer: string;
  praise: string;
  hint: string;
}
export interface PackGame {
  title: string;
  prop: string;
  opener: string;
  ending: string;
  scene: string;
  rounds: GameRound[];
}
export interface ClipBook {
  voice: string | null;
  clips: Record<string, string>;
}
export interface TopicPack {
  id: PackId;
  title: string;
  about: string;
  scope: { vi: string; en: string };
  hello: string;
  invite: string;
  sceneHints: string;
  lessons: Record<string, PackLesson>;
  games?: Record<string, PackGame>;
  /** tên tiếng Việt → khóa mô hình. */
  words?: Record<string, string>;
  clips: ClipBook;
  loadDesk(): Promise<PackDesk>;
}
export interface PackProp {
  sculpt: Sculptor;
  size: number;
  yaw?: number;
}
export interface PackDesk {
  item: { label: string; make(m: Materials, layout: DeskLayout): DeskItem };
  props?: Record<string, PackProp>;
  scenes?: Record<string, DeskSetFactory<Extract<DeskShot, { type: "game" }>>>;
}
