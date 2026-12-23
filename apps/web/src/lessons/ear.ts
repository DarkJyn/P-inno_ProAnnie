/**
 * Tai của Annie trong bài: mic mở suốt bài nhưng CHỈ xử lý khi `listen(token)` (Annie đã nói xong và đang chờ bé).
 * Mỗi câu ngắn gửi tới /api/lesson-command rồi bỏ; lỗi mạng, hết lượt, không hiểu → coi như chưa nghe gì, bé vẫn chạm được.
 */
import { requestMic, startCapture, type MicCapture } from "@/voice/capture";
import { pcm16ToBase64 } from "@/voice/pcm";
import { isLessonCommand, type LessonCommand } from "./command";
import { UtteranceCutter } from "./utterance";

export interface EarHooks {
  /** `token` là giá trị của listen() lúc bé bắt đầu câu nói. */
  onCommand(cmd: LessonCommand, token: string): void;
  onThinking(busy: boolean): void;
}

export interface LessonEar {
  /** Xin mic. Gọi ngay trong cú chạm. false = không nghe được, bài chạy bằng chạm. */
  open(hooks: EarHooks): Promise<boolean>;
  listen(token: string | null): void;
  close(): void;
}

/** Loa còn vang một chút sau khi Annie dứt lời. */
const TAIL_MS = 250;
const TIMEOUT_MS = 6000;

export async function understand(pcm: Int16Array, fetchImpl: typeof fetch = fetch): Promise<LessonCommand> {
  try {
    const r = await fetchImpl("/api/lesson-command", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pcm: pcm16ToBase64(pcm) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!r.ok) return "none";
    const { command } = (await r.json()) as { command?: unknown };
    return isLessonCommand(command) ? command : "none";
  } catch {
    return "none";
  }
}

export function createLessonEar(): LessonEar {
  let ctx: AudioContext | null = null;
  let mic: MicCapture | null = null;
  let token: string | null = null;
  let since = 0;
  let busy = false;
  let life = 0;
  const cutter = new UtteranceCutter();

  const close = () => {
    life++;
    mic?.stop();
    mic = null;
    void ctx?.close().catch(() => {});
    ctx = null;
    token = null;
    busy = false;
    cutter.reset();
  };

  return {
    close,
    listen(next) {
      if (next === token) return;
      token = next;
      since = performance.now();
      cutter.reset();
    },
    async open({ onCommand, onThinking }) {
      close();
      const mine = life;
      let stream: MediaStream | null = null;
      try {
        const c = (ctx = new AudioContext());
        void c.resume();
        stream = await requestMic();
        if (mine !== life) throw new Error("closed");
        const cap = await startCapture(c, stream, (pcm) => {
          if (token === null || busy || document.hidden || performance.now() - since < TAIL_MS) return;
          const said = cutter.push(pcm);
          if (!said) return;
          const at = token;
          busy = true;
          onThinking(true);
          void understand(said).then((cmd) => {
            if (mine !== life) return;
            busy = false;
            onThinking(false);
            onCommand(cmd, at);
          });
        });
        if (mine !== life) {
          cap.stop();
          return false;
        }
        mic = cap;
        return true;
      } catch {
        stream?.getTracks().forEach((t) => t.stop());
        if (mine === life) close();
        return false;
      }
    },
  };
}
