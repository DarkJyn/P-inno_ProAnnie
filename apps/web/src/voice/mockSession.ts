/**
 * MockLiveSession — giả lập Gemini Live khi không có key: không mic, bé gõ chữ (sendText).
 * Phát đủ chuỗi sự kiện như phiên thật: state → transcript → showVisual → focusStep 1..n.
 * Đọc lời bằng speechSynthesis vi-VN nếu trình duyệt có. Câu sau (và lượt của bé) chờ câu trước ĐỌC XONG:
 * giọng máy khởi động chậm, chạy theo đồng hồ thì câu cuối và câu đố bị cắt mất tiếng.
 */
import { VoiceEmitter } from "./emitter";
import { annieBrowserSpeaker, type SpeakHooks } from "./browserVoice";
import { BRIDGE_REST_MS, QUIZ_REST_MS, quizBridge } from "./story";
import { matchMockAnswer, parseQuizMessage, parseQuizRepeat, quizReply } from "./mockScript";
import type { StartOptions, VoiceEvents, VoiceSession, VoiceState } from "./types";

export interface SpeechLike {
  /** Phải gọi `onEnd` khi đọc xong (hoặc lỗi). */
  speak(text: string, hooks?: SpeakHooks): void;
  cancel(): void;
}

export interface MockSessionOptions {
  /** null = tắt đọc; mặc định dùng window.speechSynthesis nếu có. */
  speech?: SpeechLike | null;
  thinkMs?: number;
  stepMs?: number;
}

/** Loa trình duyệt dùng chung — cùng MỘT giọng với chạm-để-nghe ở chế độ mock (xem browserVoice.ts). */
export function browserSpeech(): SpeechLike | null {
  return annieBrowserSpeaker();
}

export class MockLiveSession implements VoiceSession {
  readonly mode = "mock" as const;
  private readonly em = new VoiceEmitter();
  private readonly speech: SpeechLike | null;
  private readonly thinkMs: number;
  private readonly stepMs: number;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private state: VoiceState = "idle";
  private busy = false;

  constructor(opts: MockSessionOptions = {}) {
    this.speech = opts.speech === undefined ? browserSpeech() : opts.speech;
    this.thinkMs = opts.thinkMs ?? 350;
    this.stepMs = opts.stepMs ?? 2200;
  }

  on<K extends keyof VoiceEvents>(ev: K, cb: (p: VoiceEvents[K]) => void): () => void {
    return this.em.on(ev, cb);
  }

  async start(_opts?: StartOptions): Promise<void> {
    if (this.state !== "idle" && this.state !== "error") return;
    this.setState("connecting");
    this.setState("listening");
  }

  /** Mock = gõ chữ: không có lượt nói. */
  beginChildTurn(): void {}
  endChildTurn(): void {}
  cancelChildTurn(): void {}

  stop(): void {
    this.cancelTurn();
    this.setState("idle");
  }

  interrupt(): void {
    if (!this.busy) return;
    this.cancelTurn();
    this.em.emit("interrupted", undefined);
    this.setState("listening");
  }

  sendText(text: string): void {
    const q = text.trim();
    if (!q) return;
    if (this.state === "idle" || this.state === "error") this.setState("listening");
    if (this.busy) {
      // Bé hỏi chen ngang → giống barge-in của phiên thật.
      this.cancelTurn();
      this.em.emit("interrupted", undefined);
    }
    this.busy = true;

    const quiz = parseQuizMessage(q);
    const repeat = parseQuizRepeat(q);
    if (!quiz && repeat === null) this.em.emit("transcript", { role: "child", text: q, final: true });
    this.setState("thinking");

    if (quiz || repeat !== null) {
      this.later(this.thinkMs, () => {
        this.say(quiz ? quizReply(quiz.choice, quiz.correct) : repeat!, true, this.stepMs, () => this.finish());
      });
      return;
    }

    const ans = matchMockAnswer(q);
    this.later(this.thinkMs, () => {
      if (ans.plan) this.em.emit("showVisual", ans.plan);
      const lines = ans.stepLines;
      const step = (i: number) => {
        if (i === lines.length) {
          const ask = (text: string) => this.say(text, true, Math.min(1500, this.stepMs), () => this.finish());
          // như phiên thật: nói nốt, câu đệm, nghỉ một nhịp rồi mới đố
          const [, before = "", question = ""] = /^(.*[.!…])?\s*([^.!…]*\?)$/.exec(ans.outro) ?? [];
          if (!ans.plan?.quiz || !question) return ask(ans.outro);
          const rest = (ms: number) => Math.min(ms, this.stepMs);
          this.later(rest(BRIDGE_REST_MS), () =>
            this.say(`${before} ${quizBridge(question)}`.trim(), false, rest(1500), () => this.later(rest(QUIZ_REST_MS + 500), () => ask(question))),
          );
          return;
        }
        this.em.emit("focusStep", i + 1);
        this.say(lines[i]!, false, this.stepMs, () => step(i + 1));
      };
      this.say(ans.intro, false, Math.min(800, this.stepMs / 3), () => step(0));
    });
  }

  private annieText = "";
  /** Đổi mỗi khi bỏ lượt: câu bị cắt có báo "xong" muộn cũng không kéo lượt cũ chạy tiếp. */
  private turn = 0;

  /** Đọc một câu; `then` chạy khi đã đọc xong VÀ đã qua `minMs` (không có giọng thì chỉ theo `minMs`). */
  private say(text: string, finalNow: boolean, minMs: number, then: () => void) {
    if (text) {
      this.setState("speaking");
      this.annieText = this.annieText ? `${this.annieText} ${text}` : text;
    }
    if (text || finalNow) this.em.emit("transcript", { role: "annie", text: this.annieText, final: finalNow });
    const turn = this.turn;
    let waited = false;
    let spoken = !this.speech || !text;
    let moved = false;
    const next = () => {
      if (moved || !waited || !spoken || turn !== this.turn) return;
      moved = true;
      then();
    };
    const heard = () => {
      spoken = true;
      next();
    };
    this.later(minMs, () => {
      waited = true;
      next();
    });
    if (spoken) return;
    this.later(4000 + 120 * text.length, heard); // trình duyệt quên báo đọc xong: đừng kẹt
    try {
      this.speech!.speak(text, { onEnd: heard });
    } catch {
      heard(); // TTS trình duyệt lỗi → vẫn chạy bằng chữ
    }
  }

  private finish() {
    this.busy = false;
    this.annieText = "";
    this.setState("listening");
  }

  private cancelTurn() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
    this.turn++;
    this.busy = false;
    this.annieText = "";
    try {
      this.speech?.cancel();
    } catch {
      /* ignore */
    }
  }

  private later(ms: number, fn: () => void) {
    this.timers.push(setTimeout(fn, ms));
  }

  private setState(s: VoiceState) {
    if (this.state === s) return;
    this.state = s;
    this.em.emit("state", s);
  }
}
