/**
 * Hợp đồng của bàn học 3D. React mô tả "đang ở cảnh nào" bằng DeskShot, thế giới tự lo máy quay, diễn hoạt và chạm.
 * Không import three ở đây: TalkScreen và test dùng được.
 */
import type { AnnieAction } from "@proannie/contracts";
import type { AnnieState } from "@proannie/edukit";
import type { StageChoice, StageScript } from "@proannie/edukit/stage";
import type { HowtoGuide } from "@/howto/schema";
import type { PackId } from "@/packs/types";

/** Món trên bàn ở màn chính. */
export type MenuKey = "draw-cat" | "draw-house" | "fold-star" | "ask-rain" | "ask-sum" | "ask-plant";

export type DeskShot =
  | { type: "home"; menu: MenuKey[] }
  /** Câu trả lời. `beat` từ 1, null = tự chạy theo nhịp; `quizOpen` khi Annie đã nói xong. script null = Annie kể bằng cử chỉ. */
  | { type: "stage"; id: number; script: StageScript | null; beat: number | null; quizOpen: boolean }
  /** Bài làm bằng tay: sổ vẽ dựng đứng. Mỗi `cue` mới = làm mẫu lại các bước from..to rồi báo onDemoEnd(cue). */
  | { type: "board"; lessonId: string; guide: HowtoGuide; from: number; to: number; cue: number | null; slow: boolean; turn: "annie" | "child"; adult: boolean }
  /** Đồ bé cần lấy ra bàn, hoặc món kết bài. */
  | { type: "show"; prop: string; glad: boolean; turn: "annie" | "child"; adult: boolean }
  /** Trò chơi của một gói: lượt `round`, `quizOpen` khi Annie đã hỏi xong. */
  | { type: "game"; pack: PackId; game: string; round: number; quizOpen: boolean }
  /** Màn đồng ý của ba mẹ và /howto: Annie đứng gọn một phía, chừa chỗ cho nội dung HTML. */
  | { type: "aside" };

/** Vật điều khiển, mỗi vật giữ MỘT nghĩa ở mọi cảnh. */
export type ControlKey = "cup" | "bell" | "home" | "key";

export type CupMode = "off" | "invite" | "listening" | "busy";

export type DeskTap =
  | { on: "menu"; key: MenuKey }
  | { on: "control"; key: ControlKey }
  | { on: "annie" }
  | { on: "board" }
  | { on: "choice"; choice: StageChoice; index: number };

/** Khung trên màn hình (CSS px) của vật chạm được, để đặt nút HTML trong suốt cho bàn phím và trình đọc màn hình. */
export interface DeskHotspot {
  id: string;
  label: string;
  tap: DeskTap;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DeskHandle {
  show(shot: DeskShot): void;
  setAnnie(state: AnnieState): void;
  /** cup: trạng thái cốc nói chuyện. level: 0..1 độ to giọng bé khi đang nghe. */
  setCup(mode: CupMode, level?: number): void;
  /** Động tác mẫu của Annie; null = về tư thế thường. */
  play(action: AnnieAction | null, slow: boolean, onEnd: () => void): void;
  /** Kết quả bé chọn, để vật phản hồi (đúng: nhảy lên, đếm lại; sai: lắc nhẹ). */
  answer(index: number, correct: boolean): void;
  /** Chuông "xong rồi" tự nhảy lên và reo một hồi (chỉ hình, tiếng do ứng dụng phát). Không có chuông trong cảnh thì thôi. */
  ringBell?(): void;
  setStill(still: boolean): void;
  resize(): void;
  dispose(): void;
}

export interface DeskOptions {
  onTap(tap: DeskTap): void;
  onHotspots(spots: DeskHotspot[]): void;
  onDemoEnd(cue: number): void;
  /** Chạm chỗ trống: không trúng (hay sát) vật nào, kể cả Annie và hai chiếc cốc. */
  onEmptyTap?(): void;
  onLost(): void;
}

/** createDesk(canvas, opts) ở ./createDesk.ts */
export type CreateDesk = (canvas: HTMLCanvasElement, opts: DeskOptions) => DeskHandle;
