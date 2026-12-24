/**
 * Một bài giới thiệu của Annie (có hình): từ lúc gọi show_visual tới khi hỏi xong câu đố, Annie giữ lượt nói.
 * Gemini kể thành nhiều lượt ngắn (mỗi focus_step một lượt), có khi im luôn giữa chừng hoặc quên hỏi câu đố.
 * Hàm thuần: phiên live hỏi `next()` mỗi khi một lượt kết thúc mà không gọi tool.
 */
import type { VisualPlan } from "@proannie/contracts";
import { overlap, wordsOf } from "./heard";
import { quizRepeatMessage } from "./mockScript";

/** Nhờ Annie kể nốt từ một bước (persona biết cách làm theo). */
export const storyGoOnMessage = (step: number, text: string) => `[Kể tiếp từ bước ${step}: ${text}]`;

export interface StoryNudge {
  message: string;
  /** Bước cần chỉ vào trên hình; null = câu đố. */
  step: number | null;
}

export class Story {
  private text = "";
  /** Bước xa nhất đã kể. */
  private told = 0;
  private quizNudged = false;

  constructor(private readonly plan: VisualPlan) {}

  hear(chunk: string): void {
    this.text += chunk;
  }

  focus(step: number): void {
    this.told = Math.max(this.told, step);
  }

  /** Việc còn thiếu; null = bài đã trọn, tới lượt bé. Mỗi bước chỉ nhắc một lần nên luôn kết thúc. */
  next(): StoryNudge | null {
    const steps = this.plan.steps ?? [];
    const said = wordsOf(this.text);
    // Annie có thể kể mà quên gọi focus_step: nghe thấy lời của bước đó cũng tính là đã kể.
    steps.forEach((s, i) => {
      if (overlap(wordsOf(s), said) >= 0.75) this.told = Math.max(this.told, i + 1);
    });
    const quiz = this.plan.quiz?.question;
    // Chỉ câu hỏi ở CUỐI lời mới tính; còn bước chưa kể thì phải đúng là câu đố, không phải câu hỏi cho vui.
    const last = /([^.!?]*)\?\s*$/.exec(this.text)?.[1];
    const quizSaid = !!quiz && last !== undefined && (this.told >= steps.length || overlap(wordsOf(quiz), wordsOf(last)) >= 0.6);
    const asked = !quiz || this.quizNudged || quizSaid;
    if (this.told < steps.length && !quizSaid) {
      const step = ++this.told;
      return { message: storyGoOnMessage(step, steps[step - 1]!), step };
    }
    if (asked) return null;
    this.quizNudged = true;
    return { message: quizRepeatMessage(quiz), step: null };
  }
}
