/**
 * [DEMO rảnh tay] Kênh chẩn đoán: bật bằng `?debug=1` trên /talk. Ghi console + phát sự kiện cho bảng debug.
 * Không ghi audio, chỉ ghi chữ wakeword nghe được và mức âm lượng.
 */
export type VoiceDebugEvent =
  | { kind: "wake-heard"; text: string; final: boolean; matched: boolean }
  | { kind: "wake-status"; status: string }
  | { kind: "level"; rms: number; threshold: number }
  | { kind: "turn"; status: string };

type Listener = (e: VoiceDebugEvent) => void;
const listeners = new Set<Listener>();
let enabled: boolean | null = null;

export function voiceDebugEnabled(): boolean {
  if (enabled === null) {
    try {
      enabled = typeof window !== "undefined" && new URLSearchParams(window.location.search).has("debug");
    } catch {
      enabled = false;
    }
  }
  return enabled;
}

export function voiceDebug(e: VoiceDebugEvent): void {
  if (!voiceDebugEnabled()) return;
  if (e.kind !== "level") console.info("[voice-debug]", e);
  for (const l of listeners) l(e);
}

export function onVoiceDebug(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
