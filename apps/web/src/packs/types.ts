/** Hợp đồng của một gói chủ đề. Máy chủ cũng nhập file này nên chỉ `import type` phần 3D. */
import type { VisualKind, VisualPlan } from "@proannie/contracts";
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
export type Amount = "weightKg" | "heightCm" | "lengthCm" | "speedKmh";
/**
 * Một vật gói mang tới, kèm những điều đã biết chắc về nó. Lõi ghép các vật này với format có sẵn để trả lời.
 * Không chắc thì bỏ trống: thiếu số liệu còn hơn dạy sai. Mã component trùng khóa mô hình.
 */
export interface PackComponent {
  prop: string;
  /** Tên đầu là tên Annie đọc. */
  names: string[];
  /** Mức thường gặp của con trưởng thành; chỉ dùng để so hơn kém, không đọc con số cho bé. */
  amounts?: Partial<Record<Amount, number>>;
  /** { "chân": 4 }: chỉ ghi khi mô hình có chân (bánh) để bé nhìn. */
  counts?: Record<string, number>;
  /** Khóa + giá trị đọc liền thành lời: { sống: ["dưới nước"] }. Các giá trị cùng khóa phải loại trừ nhau. */
  groups?: Record<string, string[]>;
  /** Tên món được phép chiếu cạnh con vật. Con ăn thịt để trống, dùng nhóm "ăn". */
  eats?: string[];
  parts?: { name: string; use: string }[];
  /** Mã component theo tuổi, nhỏ đến lớn. */
  stages?: string[];
}
export interface TopicPack {
  id: PackId;
  title: string;
  about: string;
  scope: { vi: string; en: string };
  hello: string;
  invite: string;
  /** Tốc độ trong gói là lúc chạy hết sức, không phải lúc đi thường. */
  topSpeed?: boolean;
  /** "con nào" hay "cái nào" khi hỏi chọn một vật trong gói. */
  which: string;
  components: Record<string, PackComponent>;
  /** Format gói này dùng được. */
  formats: readonly VisualKind[];
  /** Hiện tượng không phải đồ vật (mưa rơi, Trái Đất quay). */
  sceneHints?: string;
  lessons: Record<string, PackLesson>;
  games?: Record<string, PackGame>;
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
