/**
 * Một giọng duy nhất cho Annie.
 * - Chế độ live: mọi lời nói là giọng Gemini (LIVE_VOICE_NAME). Không dùng speechSynthesis.
 * - Chế độ mock (không có key): MỘT giọng trình duyệt tiếng Việt, chọn tất định và dùng lại cho mọi câu.
 */

/** Tin nhắn gửi Annie khi bé chạm một nhãn trên hình (persona biết cách đọc ngắn gọn). */
export function tapToHearMessage(label: string): string {
  return `[Bé chạm: ${label}]`;
}

// Ưu tiên giọng tự nhiên; tên giọng khác nhau theo trình duyệt / hệ điều hành.
const PREFERRED = [/google.*(ti[eế]ng vi[eệ]t|vietnam)/i, /hoaimy/i, /natural/i, /microsoft an\b/i, /namminh/i];

/** Chọn tất định một giọng vi-VN; null nếu máy không có giọng tiếng Việt. */
export function pickAnnieBrowserVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const vi = voices.filter((v) => v.lang?.toLowerCase().replace("_", "-").startsWith("vi"));
  if (vi.length === 0) return null;
  for (const re of PREFERRED) {
    const hit = vi.filter((v) => re.test(v.name)).sort((a, b) => a.name.localeCompare(b.name))[0];
    if (hit) return hit;
  }
  return [...vi].sort((a, b) => a.name.localeCompare(b.name))[0]!;
}

/** Mốc bắt đầu/kết thúc một câu (để đồng bộ hình với lời). Không có giọng vi-VN → mô phỏng theo độ dài chữ. */
export interface SpeakHooks {
  onStart?: () => void;
  onEnd?: () => void;
}

export interface BrowserSpeaker {
  speak(text: string, hooks?: SpeakHooks): void;
  cancel(): void;
  /** Tên giọng vi-VN đang dùng (null nếu máy không có). Chờ danh sách giọng nạp xong. */
  voiceName(): Promise<string | null>;
}

/** Trình duyệt mới mở lần đầu có khi mất hơn hai giây mới có danh sách giọng. */
const VOICE_WAIT_MS = 4000;
let shared: BrowserSpeaker | null | undefined;

/**
 * Loa trình duyệt dùng chung (singleton) cho mock: cùng giọng, cùng tốc độ, cùng cao độ ở mọi nơi.
 * Danh sách giọng nạp bất đồng bộ → câu nói trước khi nạp xong sẽ chờ (tối đa 1.5 s) thay vì
 * rơi vào giọng mặc định của hệ thống. Không có giọng tiếng Việt → im lặng (không đọc bằng giọng Anh).
 */
export function annieBrowserSpeaker(): BrowserSpeaker | null {
  if (shared !== undefined) return shared;
  if (typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    return (shared = null);
  }
  const synth = window.speechSynthesis;
  let voice: SpeechSynthesisVoice | null = null;
  let resolved = false;
  const waiters: Array<() => void> = [];
  let gen = 0; // cancel() tăng gen → câu đang chờ giọng nạp xong bị bỏ, nhưng voiceName() vẫn được trả lời
  const resolve = () => {
    if (resolved) return;
    // Chrome trả danh sách làm hai đợt, đợt đầu thường chưa có giọng Việt: chưa thấy thì chờ tiếp tới hết hạn
    voice = pickAnnieBrowserVoice(synth.getVoices());
    if (!voice) return;
    resolved = true;
    waiters.splice(0).forEach((f) => f());
  };
  resolve();
  if (!resolved) {
    synth.addEventListener?.("voiceschanged", resolve);
    setTimeout(() => {
      resolved = true;
      voice = pickAnnieBrowserVoice(synth.getVoices());
      waiters.splice(0).forEach((f) => f());
    }, VOICE_WAIT_MS);
  }
  /** Danh sách tới muộn hơn mức chờ thì tìm lại, kẻo cả phiên bị coi là máy không có giọng Việt. */
  const find = () => (voice ??= pickAnnieBrowserVoice(synth.getVoices()));
  const say = (text: string, hooks?: SpeakHooks) => {
    const vi = find();
    if (!vi) {
      // Máy không có giọng tiếng Việt: im lặng, nhưng vẫn phát mốc để hình chạy đúng nhịp.
      if (hooks) {
        hooks.onStart?.();
        setTimeout(() => hooks.onEnd?.(), Math.max(600, text.length * 55));
      }
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.voice = vi;
    u.lang = vi.lang;
    u.rate = 0.95;
    u.pitch = 1.1;
    if (hooks?.onStart) u.onstart = () => hooks.onStart?.();
    if (hooks?.onEnd) {
      u.onend = () => hooks.onEnd?.();
      u.onerror = () => hooks.onEnd?.();
    }
    synth.speak(u);
  };
  shared = {
    speak(text, hooks) {
      if (!text) return;
      if (resolved) return say(text, hooks);
      const g = gen;
      waiters.push(() => {
        if (g === gen) say(text, hooks);
      });
    },
    cancel() {
      gen++;
      synth.cancel();
    },
    voiceName() {
      if (resolved) return Promise.resolve(find()?.name ?? null);
      // tsconfig lib chưa có Promise.withResolvers → dùng dạng executor.
      return new Promise<string | null>((res) => waiters.push(() => res(voice?.name ?? null)));
    },
  };
  return shared;
}

/** Chỉ dành cho test. */
export function _resetBrowserSpeakerForTest() {
  shared = undefined;
}
