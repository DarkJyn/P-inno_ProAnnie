/**
 * [DEMO rảnh tay] Cổng mở lượt của bé khi mic mở liên tục: phát hiện "bé bắt đầu nói".
 * Bản demo dùng năng lượng (RMS) với ngưỡng thích nghi theo tiếng nền, giống silence.ts nhưng chặt hơn
 * (phải có tiếng nói liên tục ≥ minSpeechMs trong cửa sổ gần nhất). Bản chính thức thay bằng Silero VAD
 * (docs/superpowers/specs/2026-11-29-handsfree-voice-design.md §5.3).
 */

import { voiceDebug } from "./debug";

const SPEECH_MIN_RMS = 700; // chặt hơn silence.ts (500): mic mở suốt nên tiếng nền phải khó lọt
const SPEECH_OVER_FLOOR = 3.5;
const FLOOR_CAP = 1200;
const FLOOR_WINDOW_MS = 2000;

export interface SpeechGateOptions {
  /** Tiếng nói (gần như) liên tục bao lâu thì mở lượt. */
  minSpeechMs?: number;
  sampleRate?: number;
}

export class EnergySpeechGate {
  private readonly minSpeechMs: number;
  private readonly sampleRate: number;
  private recent: number[] = [];
  private speechMs = 0;
  private gapMs = 0;
  private peak = 0;
  private peakFrames = 0;

  constructor(opts: SpeechGateOptions = {}) {
    this.minSpeechMs = opts.minSpeechMs ?? 200;
    this.sampleRate = opts.sampleRate ?? 16000;
  }

  reset(): void {
    this.speechMs = this.gapMs = 0;
  }

  /** Đẩy một khung PCM16; true ở khung mà bé được coi là đã bắt đầu nói (rồi tự reset). */
  push(pcm: Int16Array): boolean {
    if (pcm.length === 0) return false;
    const ms = (pcm.length / this.sampleRate) * 1000;
    let sum = 0;
    for (let i = 0; i < pcm.length; i++) sum += pcm[i]! * pcm[i]!;
    const rms = Math.sqrt(sum / pcm.length);

    this.recent.push(rms);
    const maxFrames = Math.max(1, Math.round(FLOOR_WINDOW_MS / ms));
    if (this.recent.length > maxFrames) this.recent.shift();
    const floor = Math.min(FLOOR_CAP, ...this.recent);
    const threshold = Math.max(SPEECH_MIN_RMS, floor * SPEECH_OVER_FLOOR);
    const isSpeech = rms >= threshold;
    this.peak = Math.max(this.peak, rms);
    if (++this.peakFrames >= 10) {
      voiceDebug({ kind: "level", rms: Math.round(this.peak), threshold: Math.round(threshold) });
      this.peak = this.peakFrames = 0;
    }

    if (isSpeech) {
      this.speechMs += ms;
      this.gapMs = 0;
      if (this.speechMs >= this.minSpeechMs) {
        this.reset();
        return true;
      }
      return false;
    }
    // Cho phép khoảng hở ngắn giữa các âm tiết; hở lâu thì đếm lại.
    this.gapMs += ms;
    if (this.gapMs > 120) this.speechMs = 0;
    return false;
  }
}
