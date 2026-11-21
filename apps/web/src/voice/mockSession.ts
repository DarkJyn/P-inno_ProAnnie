/**
 * MockLiveSession — giả lập Gemini Live khi không có key: không mic, bé gõ chữ (sendText).
 * Phát đủ chuỗi sự kiện như phiên thật: state → transcript → showVisual → focusStep 1..n.
 * Đọc lời bằng speechSynthesis vi-VN nếu trình duyệt có; nhịp focusStep do timer quyết định.
 */
import { VoiceEmitter } from "./emitter";
import { matchMockAnswer, parseQuizMessage, quizReply } from "./mockScript";
import type { VoiceEvents, VoiceSession, VoiceState } from "./types";

export interface SpeechLike {
  speak(text: string): void;
  cancel(): void;
}

export interface MockSessionOptions {
  /** null = tắt đọc; mặc định dùng window.speechSynthesis nếu có. */
  speech?: SpeechLike | null;
  thinkMs?: number;
  stepMs?: number;
}

export function browserSpeech(): SpeechLike | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const synth = window.speechSynthesis;
  const pickVoice = () => synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith("vi")) ?? null;
  return {
    speak(text) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "vi-VN";
      const v = pickVoice();
      if (v) u.voice = v;
      u.rate = 0.95;
      u.pitch = 1.15;
      synth.speak(u);
    },
    cancel() {
      synth.cancel();
    },
  };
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

  async start(): Promise<void> {
    if (this.state !== "idle" && this.state !== "error") return;
    this.setState("connecting");
    this.setState("listening");
  }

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
    if (!quiz) this.em.emit("transcript", { role: "child", text: q, final: true });
    this.setState("thinking");

    if (quiz) {
      this.later(this.thinkMs, () => {
        this.say(quizReply(quiz.choice, quiz.correct), true);
        this.later(this.stepMs, () => this.finish());
      });
      return;
    }

    const ans = matchMockAnswer(q);
    this.later(this.thinkMs, () => {
      if (ans.plan) this.em.emit("showVisual", ans.plan);
      this.say(ans.intro, false);
      const lines = ans.stepLines;
      lines.forEach((line, i) => {
        this.later(this.stepMs * i + Math.min(800, this.stepMs / 3), () => {
          this.em.emit("focusStep", i + 1);
          this.say(line, false);
        });
      });
      const end = this.stepMs * lines.length + Math.min(800, this.stepMs / 3);
      this.later(end, () => {
        if (ans.outro) this.say(ans.outro, false);
        this.em.emit("transcript", { role: "annie", text: this.annieText, final: true });
        this.later(Math.min(1500, this.stepMs), () => this.finish());
      });
    });
  }

  private annieText = "";

  private say(text: string, finalNow: boolean) {
    if (!text) return;
    this.setState("speaking");
    this.annieText = this.annieText ? `${this.annieText} ${text}` : text;
    this.em.emit("transcript", { role: "annie", text: this.annieText, final: finalNow });
    try {
      this.speech?.speak(text);
    } catch {
      /* TTS trình duyệt lỗi → vẫn chạy bằng chữ */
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
