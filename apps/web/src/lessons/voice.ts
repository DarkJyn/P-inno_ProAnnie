/**
 * Tiếng Annie trong bài: ưu tiên file thu sẵn (public/lessons), rồi giọng trình duyệt, rồi im lặng có nhịp.
 * Bài không bao giờ được kẹt vì tiếng: `onEnd` luôn được gọi đúng một lần, trừ khi đã `stop()`.
 */
import { annieBrowserSpeaker, type BrowserSpeaker } from "@/voice/browserVoice";
import manifest from "./clips.json";

export interface LessonVoice {
  say(text: string, onEnd: () => void): void;
  stop(): void;
}

export interface LessonVoiceOptions {
  /** từng câu (xem sentencesOf) → tên file trong /lessons/. */
  clips?: Record<string, string>;
  speaker?: BrowserSpeaker | null;
}

/** Tiếng được thu theo từng câu; một lời của Annie phát nối các câu. */
export const sentencesOf = (text: string): string[] => (text.match(/[^.!?]+[.!?]*/g) ?? []).map((s) => s.trim()).filter(Boolean);

const silentMs = (text: string) => Math.max(900, 60 * text.length);
const giveUpMs = (text: string) => 4000 + 120 * text.length;

export function createLessonVoice(opts: LessonVoiceOptions = {}): LessonVoice {
  const clips = opts.clips ?? (manifest.clips as Record<string, string>);
  let cancel: (() => void) | null = null;

  const stop = () => {
    cancel?.();
    cancel = null;
  };

  return {
    stop,
    say(text, onEnd) {
      stop();
      const speaker = opts.speaker === undefined ? annieBrowserSpeaker() : opts.speaker;
      let live = true;
      let audio: HTMLAudioElement | null = null;
      let speaking = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const end = () => {
        if (!live) return;
        live = false;
        clearTimeout(timer);
        cancel = null;
        onEnd();
      };
      cancel = () => {
        live = false;
        clearTimeout(timer);
        audio?.pause();
        if (speaking) speaker?.cancel();
      };
      const fallback = () => {
        if (!live || speaking) return;
        clearTimeout(timer);
        if (!speaker) {
          timer = setTimeout(end, silentMs(text));
          return;
        }
        speaking = true;
        timer = setTimeout(() => {
          speaker.cancel();
          end();
        }, giveUpMs(text));
        speaker.speak(text, { onEnd: end });
      };
      const files = sentencesOf(text).map((s) => clips[s]);
      if (!files.length || files.some((f) => !f) || typeof Audio === "undefined") return fallback();
      let heard = false; // đã phát được gì chưa: rồi thì lỗi giữa chừng coi như xong, không đọc lại từ đầu
      const broken = () => {
        audio?.pause();
        if (heard) end();
        else fallback();
      };
      const play = (i: number) => {
        if (!live || speaking) return;
        if (i === files.length) return end();
        const a = (audio = new Audio(`/lessons/${files[i]}`));
        a.onended = () => {
          if (a !== audio) return;
          heard = true;
          play(i + 1);
        };
        a.onerror = broken;
        a.play()?.catch?.(broken);
      };
      timer = setTimeout(() => {
        // Đã phát mà không báo hết → coi như xong. Mạng chậm, chưa phát được → bỏ file để nó không vang chồng câu sau.
        heard ||= (audio?.currentTime ?? 0) > 0;
        broken();
      }, giveUpMs(text));
      play(0);
    },
  };
}

/** Annie có phát ra tiếng Việt được trên máy này không (file thu sẵn hoặc giọng trình duyệt). */
export async function lessonVoiceAvailable(opts: { voice?: string | null; speaker?: BrowserSpeaker | null } = {}): Promise<boolean> {
  if ((opts.voice === undefined ? manifest.voice : opts.voice) !== null) return true;
  const speaker = opts.speaker === undefined ? annieBrowserSpeaker() : opts.speaker;
  return !!speaker && (await speaker.voiceName()) !== null;
}
