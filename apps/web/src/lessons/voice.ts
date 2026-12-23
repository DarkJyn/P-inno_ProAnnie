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
  /** câu → tên file trong /lessons/. */
  clips?: Record<string, string>;
  speaker?: BrowserSpeaker | null;
}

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
      const file = clips[text];
      if (!file || typeof Audio === "undefined") return fallback();
      audio = new Audio(`/lessons/${file}`);
      audio.onended = end;
      audio.onerror = fallback;
      timer = setTimeout(() => {
        // Đã phát mà không báo hết → coi như xong. Mạng chậm, chưa phát được → bỏ file để nó không vang chồng câu sau.
        const heard = (audio?.currentTime ?? 0) > 0;
        audio?.pause();
        if (heard) end();
        else fallback();
      }, giveUpMs(text));
      audio.play()?.catch?.(fallback);
    },
  };
}

/** Annie có phát ra tiếng Việt được trên máy này không (file thu sẵn hoặc giọng trình duyệt). */
export async function lessonVoiceAvailable(opts: { voice?: string | null; speaker?: BrowserSpeaker | null } = {}): Promise<boolean> {
  if ((opts.voice === undefined ? manifest.voice : opts.voice) !== null) return true;
  const speaker = opts.speaker === undefined ? annieBrowserSpeaker() : opts.speaker;
  return !!speaker && (await speaker.voiceName()) !== null;
}
