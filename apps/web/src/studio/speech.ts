/**
 * Giọng đọc của Annie trong Studio: dùng đúng loa trình duyệt vi-VN của app (một giọng duy nhất, xem voice/browserVoice.ts).
 * Mỗi câu có mốc bắt đầu/kết thúc để hình chạy đúng nhịp lời; `stopSpeaking()` luôn gọi nốt onEnd của các câu đang chờ,
 * nên trạng thái "đang nói" của giao diện không bao giờ kẹt khi bị ngắt.
 */
import { annieBrowserSpeaker } from "@/voice/browserVoice";

const pending = new Set<() => void>();

export interface LineHooks {
  onStart?: () => void;
  onEnd?: () => void;
}

/** Máy/trình duyệt có speechSynthesis không (không có → mọi hàm đọc là no-op, không phát mốc). */
export function speechAvailable(): boolean {
  return annieBrowserSpeaker() !== null;
}

/** Đọc một câu. Trả false nếu không có loa (không gọi hooks). */
export function speakLine(text: string, hooks: LineHooks = {}): boolean {
  const speaker = annieBrowserSpeaker();
  const spoken = toSpoken(text);
  if (!speaker || !spoken) return false;
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    pending.delete(end);
    hooks.onEnd?.();
  };
  pending.add(end);
  speaker.speak(spoken, { onStart: hooks.onStart, onEnd: end });
  return true;
}

export function stopSpeaking(): void {
  annieBrowserSpeaker()?.cancel();
  for (const end of [...pending]) end();
}

/** Tên giọng vi-VN đang dùng; null = máy không có (Annie im lặng, hình vẫn chạy theo nhịp). undefined = không có loa. */
export async function annieVoiceName(): Promise<string | null | undefined> {
  const speaker = annieBrowserSpeaker();
  return speaker ? speaker.voiceName() : undefined;
}

/** Chữ hiển thị → chữ để đọc: bỏ số thứ tự bước, đọc dấu phép tính bằng lời. */
export function toSpoken(line: string): string {
  return line
    .replace(/^\s*\d+[.)]\s+/, "")
    .replace(/(\d)\s*[×x]\s*(\d)/g, "$1 nhân $2")
    .replace(/(\d)\s*÷\s*(\d)/g, "$1 chia $2")
    .replace(/(\d)\s*\+\s*(\d)/g, "$1 cộng $2")
    .replace(/(\d)\s*[-–]\s*(\d)/g, "$1 trừ $2")
    .replace(/\s*=\s*/g, " bằng ")
    .replace(/[“”"]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
