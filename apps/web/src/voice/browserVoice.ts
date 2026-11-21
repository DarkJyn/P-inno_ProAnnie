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

export interface BrowserSpeaker {
  speak(text: string): void;
  cancel(): void;
}

const VOICE_WAIT_MS = 1500;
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
  const resolve = () => {
    if (resolved) return;
    const list = synth.getVoices();
    if (list.length === 0) return;
    resolved = true;
    voice = pickAnnieBrowserVoice(list);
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
  const say = (text: string) => {
    if (!voice) return;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.95;
    u.pitch = 1.1;
    synth.speak(u);
  };
  shared = {
    speak(text) {
      if (!text) return;
      if (resolved) say(text);
      else waiters.push(() => say(text));
    },
    cancel() {
      waiters.length = 0;
      synth.cancel();
    },
  };
  return shared;
}

/** Chỉ dành cho test. */
export function _resetBrowserSpeakerForTest() {
  shared = undefined;
}
