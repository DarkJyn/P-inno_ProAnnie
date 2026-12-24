/**
 * Một bài giới thiệu của Annie (có hình): từ lúc gọi show_visual tới khi hỏi xong câu đố, Annie giữ lượt nói.
 * Ứng dụng cầm nhịp chứ không phải Gemini: mời kể TỪNG bước, loa đọc hết bước này mới mời bước sau, nói một
 * câu đệm rồi mới đố. Nhờ vậy hình, tiếng và chữ luôn ở cùng một bước (để Gemini tự gọi focus_step thì lúc báo
 * trước, lúc báo sau, có khi im hẳn hơn mười giây).
 * Hàm thuần: phiên live gọi `follow()` với phần lời bé ĐÃ nghe, và `next()` khi một đoạn đã phát hết.
 */
import type { VisualPlan } from "@proannie/contracts";
import { overlap, wordsOf } from "./heard";
import { quizRepeatMessage } from "./mockScript";

/** Mời Annie kể một bước (persona biết cách làm theo). */
export const storyStepMessage = (step: number, text: string) => `[Kể bước ${step}: ${text}]`;
/** Câu đệm báo cho bé biết đã kể xong và sắp tới câu đố. */
export const storyBridgeMessage = (text: string) => `[Báo đố: ${text}]`;
const BRIDGES = ["Kể xong rồi! Giờ Annie đố bé nhé!", "Hay quá phải không nào! Giờ mình chơi đố vui nhé!", "Vậy là xong rồi! Bé nghe Annie đố nhé!"] as const;
export const quizBridge = (question: string): string => BRIDGES[question.length % BRIDGES.length]!;
/** Kể xong, im một nhịp cho bé ngấm rồi mới nói câu đệm. Cộng thêm chừng 1 s Gemini cần để mở lời. */
export const BRIDGE_REST_MS = 800;
/** Từ câu đệm tới câu đố: đủ để bé quay sang nghe. */
export const QUIZ_REST_MS = 500;

export interface StoryCue {
  message: string;
  /** Bước cần chỉ vào trên hình; null = câu đệm hoặc câu đố. */
  step: number | null;
  restMs: number;
}

export class Story {
  /** Bước xa nhất đã kể. */
  private told = 0;
  private bridged = false;
  private asked: boolean;
  private last = "";
  private readonly steps: readonly string[];
  private readonly quiz: string | undefined;

  constructor(plan: VisualPlan) {
    this.steps = plan.steps ?? [];
    this.quiz = plan.quiz?.question;
    this.asked = !this.quiz;
  }

  /** Gemini gọi vẽ hai lần liền cho cùng một câu hỏi, chưa kể bước nào: cứ giữ hình đang có. */
  repeats(plan: VisualPlan): boolean {
    return this.told === 0 && this.steps.join("|") === (plan.steps ?? []).join("|") && this.quiz === plan.quiz?.question;
  }

  get hasSteps(): boolean {
    return this.steps.length > 0;
  }

  /**
   * Lời của đoạn đang nói mà bé đã nghe tới. Annie lỡ kể luôn sang bước sau thì trả về bước đó để hình theo kịp.
   * Câu đầu của đoạn là câu mở bài hoặc chính bước được mời, không tính.
   */
  follow(heard: string): number | null {
    this.last = heard;
    const rest = heard.replace(/^\s*[^.!?…]*[.!?…]*/, "");
    const said = wordsOf(rest);
    const before = this.told;
    while (this.told < this.steps.length && said.length && overlap(wordsOf(this.steps[this.told]!), said) >= 0.75) this.told++;
    return this.told > before ? this.told : null;
  }

  /** Việc tiếp theo; null = bài đã trọn, tới lượt bé. Mỗi bước chỉ mời một lần nên luôn kết thúc. */
  next(): StoryCue | null {
    const question = /([^.!?…]*)\?\s*$/.exec(this.last)?.[1];
    if (this.quiz && question && overlap(wordsOf(this.quiz), wordsOf(question)) >= 0.6) this.asked = true;
    this.last = "";
    if (this.told < this.steps.length && !(this.quiz && this.asked)) {
      const step = ++this.told;
      return { message: storyStepMessage(step, this.steps[step - 1]!), step, restMs: 0 };
    }
    if (this.asked) return null;
    if (!this.bridged) {
      this.bridged = true;
      return { message: storyBridgeMessage(quizBridge(this.quiz!)), step: null, restMs: BRIDGE_REST_MS };
    }
    this.asked = true;
    return { message: quizRepeatMessage(this.quiz!), step: null, restMs: QUIZ_REST_MS };
  }
}
