/**
 * [DEMO rảnh tay] Máy trạng thái ngủ/thức bọc ngoài VoiceSession (spec §5.2):
 *
 *   off ──enable() (cú chạm "Bật Annie")──▶ asleep ──"Annie ơi"──▶ awake ──im IDLE_SLEEP_MS──▶ asleep
 *
 * - asleep: chỉ wakeword chạy; phiên Live đã đóng (không token, không audio gửi Gemini).
 * - awake: phiên Live mở, tự mở lượt khi bé nói (session.setAutoTurn). Annie đang nói/nghĩ mà bé gọi
 *   "Annie ơi" → interrupt(); lượt mới tự mở khi bé nói tiếp. Bỏ qua wakeword ngay sau khi chính Annie
 *   nói chữ "Annie" (tiếng vọng).
 * Logic thuần, deps tiêm vào để test được.
 */
import { GREET_AFTER_WAKE_MS, IDLE_SLEEP_MS, IDLE_SLEEP_QUIZ_MS, SELF_MENTION_WINDOW_MS, WAKE_GREETING_MESSAGE } from "./config";
import { voiceDebug } from "./debug";
import type { VoiceSession, VoiceState } from "./types";
import { mentionsAnnie, type WakeListener, type WakeListenerOptions } from "./wakeword";

export type HandsFreeState = "off" | "asleep" | "awake";

export interface HandsFreeDeps {
  session: VoiceSession;
  createListener: (opts: WakeListenerOptions) => WakeListener | null;
  /** Gọi trong enable() (cú chạm) để tạo tiếng chuông được phép phát. */
  createChime?: () => (kind: "wake" | "sleep") => void;
  now?: () => number;
  onState?: (s: HandsFreeState) => void;
  /** Wakeword không dùng được (bị chặn quyền mic…) → UI quay về bấm mic. */
  onUnavailable?: (reason: string) => void;
}

export class HandsFreeController {
  private st: HandsFreeState = "off";
  private listener: WakeListener | null = null;
  private voice: VoiceState = "idle";
  private childTurn = false;
  private spokeSinceWake = false;
  private quizPending = false;
  private annieMentions = 0;
  private lastSelfMention = -Infinity;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private greetTimer: ReturnType<typeof setTimeout> | null = null;
  private offs: Array<() => void> = [];
  private readonly now: () => number;
  private chime: ((kind: "wake" | "sleep") => void) | null = null;

  constructor(private readonly deps: HandsFreeDeps) {
    this.now = deps.now ?? Date.now;
  }

  get state(): HandsFreeState {
    return this.st;
  }

  /** Gọi trong cú chạm của người dùng (mở quyền mic / âm thanh cho cả phiên trang). */
  enable(): boolean {
    if (this.st !== "off") return true;
    const s = this.deps.session;
    this.listener = this.deps.createListener({
      onWake: () => this.onWake(),
      onFatal: (reason) => {
        this.disable();
        this.deps.onUnavailable?.(reason);
      },
    });
    if (!this.listener) {
      this.deps.onUnavailable?.("unsupported");
      return false;
    }
    this.offs.push(
      s.on("state", (v) => this.onVoiceState(v)),
      s.on("childTurn", (on) => {
        this.childTurn = on;
        if (on) {
          this.spokeSinceWake = true;
          this.clearGreet();
        }
        this.scheduleIdle();
      }),
      s.on("transcript", (t) => {
        if (t.role !== "annie") return;
        const n = mentionsAnnie(t.text);
        if (n > this.annieMentions) this.lastSelfMention = this.now();
        this.annieMentions = t.final ? 0 : n;
      }),
    );
    if (typeof document !== "undefined") {
      const onVis = () => {
        if (document.visibilityState === "hidden") this.sleep();
      };
      document.addEventListener("visibilitychange", onVis);
      this.offs.push(() => document.removeEventListener("visibilitychange", onVis));
    }
    this.chime ??= this.deps.createChime?.() ?? null;
    this.listener.start();
    this.set("asleep");
    return true;
  }

  disable(): void {
    if (this.st === "off") return;
    this.listener?.stop();
    this.listener = null;
    for (const off of this.offs.splice(0)) off();
    this.clearTimers();
    if (this.st === "awake") {
      this.deps.session.setAutoTurn?.(false);
      this.deps.session.stop();
    }
    this.set("off");
  }

  /** Đánh thức (wakeword, hoặc chạm mic khi đang ngủ). */
  wake(): void {
    if (this.st !== "asleep") return;
    const s = this.deps.session;
    this.spokeSinceWake = false;
    this.annieMentions = 0;
    this.set("awake");
    this.chime?.("wake");
    s.setAutoTurn?.(true);
    void s.start();
    this.greetTimer = setTimeout(() => {
      this.greetTimer = null;
      if (this.st === "awake" && !this.spokeSinceWake && !this.childTurn) s.sendText(WAKE_GREETING_MESSAGE);
    }, GREET_AFTER_WAKE_MS);
  }

  sleep(): void {
    if (this.st !== "awake") return;
    this.clearTimers();
    this.deps.session.setAutoTurn?.(false);
    this.deps.session.stop();
    this.chime?.("sleep");
    this.set("asleep");
  }

  /** Có câu đố đang chờ bé trả lời → ngủ muộn hơn. */
  setQuizPending(on: boolean): void {
    this.quizPending = on;
    this.scheduleIdle();
  }

  // ------------------------------------------------------------ internals

  private onWake() {
    if (this.st === "asleep") return this.wake();
    if (this.st !== "awake") return;
    if (this.now() - this.lastSelfMention < SELF_MENTION_WINDOW_MS) {
      voiceDebug({ kind: "wake-status", status: "bỏ qua wakeword: Annie vừa tự nói 'Annie'" });
      return; // tiếng vọng của chính Annie
    }
    if (this.voice === "speaking" || this.voice === "thinking") this.deps.session.interrupt();
    this.scheduleIdle();
  }

  private onVoiceState(v: VoiceState) {
    this.voice = v;
    if (this.st !== "awake") return;
    if (v === "error") {
      // Lỗi mạng/token khi đang thức → về ngủ, gọi lại để thử tiếp.
      this.clearTimers();
      this.deps.session.setAutoTurn?.(false);
      this.set("asleep");
      return;
    }
    if (v === "speaking" || v === "thinking") this.clearGreet();
    this.scheduleIdle();
  }

  private scheduleIdle() {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
    if (this.st !== "awake" || this.voice !== "listening" || this.childTurn) return;
    this.idleTimer = setTimeout(() => this.sleep(), this.quizPending ? IDLE_SLEEP_QUIZ_MS : IDLE_SLEEP_MS);
  }

  private clearGreet() {
    if (this.greetTimer) clearTimeout(this.greetTimer);
    this.greetTimer = null;
  }

  private clearTimers() {
    this.clearGreet();
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }

  private set(s: HandsFreeState) {
    if (s === this.st) return;
    this.st = s;
    voiceDebug({ kind: "wake-status", status: `hands-free: ${s}` });
    this.deps.onState?.(s);
  }
}

/** Tiếng chuông ngắn (WebAudio). Tạo AudioContext trong cú chạm enable để được phép phát. */
export function createChime(): (kind: "wake" | "sleep") => void {
  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioContext();
  } catch {
    return () => {};
  }
  return (kind) => {
    if (!ctx) return;
    void ctx.resume().catch(() => {});
    const notes = kind === "wake" ? [660, 990] : [880, 520];
    const t0 = ctx.currentTime + 0.02;
    notes.forEach((f, i) => {
      const osc = ctx!.createOscillator();
      const g = ctx!.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      const t = t0 + i * 0.13;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      osc.connect(g).connect(ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  };
}
