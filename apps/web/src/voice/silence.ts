/**
 * Phát hiện "bé nói xong" ở client: bé đã nói (≥ minSpeechMs) rồi im lặng liên tục ≥ silenceMs.
 * Thuần, test được. Năng lượng (RMS) từng khung PCM16; ngưỡng thích nghi theo tiếng nền:
 * - nền = min RMS trong ~1.5 s gần nhất (thống kê cực tiểu), chặn trên FLOOR_CAP để một tiếng nói kéo dài
 *   không bị coi là "nền";
 * - khung là tiếng nói khi RMS ≥ max(SPEECH_MIN_RMS, nền × SPEECH_OVER_FLOOR).
 * Không dùng VAD của server: mic chỉ gửi trong lượt của bé, và đóng ngay khi bé dừng nói.
 */

const SPEECH_MIN_RMS = 500; // ~ -36 dBFS
const SPEECH_OVER_FLOOR = 3;
const FLOOR_CAP = 1000; // ~ -30 dBFS
const FLOOR_WINDOW_MS = 1500;

export interface SilenceDetectorOptions {
  /** Im lặng liên tục bao lâu thì coi là bé nói xong. */
  silenceMs?: number;
  /** Phải nói ít nhất bấy nhiêu (tổng) thì mới tính — lọc tiếng "cạch" ngắn. */
  minSpeechMs?: number;
  sampleRate?: number;
}

export class SilenceDetector {
  private readonly silenceMs: number;
  private readonly minSpeechMs: number;
  private readonly sampleRate: number;
  private recent: number[] = [];
  private speechMs = 0;
  private silentMs = 0;
  private ended = false;

  constructor(opts: SilenceDetectorOptions = {}) {
    this.silenceMs = opts.silenceMs ?? 1000;
    this.minSpeechMs = opts.minSpeechMs ?? 250;
    this.sampleRate = opts.sampleRate ?? 16000;
  }

  /** Bé đã nói đủ dài để tính chưa. */
  get heardSpeech(): boolean {
    return this.speechMs >= this.minSpeechMs;
  }

  reset(): void {
    this.recent = [];
    this.speechMs = this.silentMs = 0;
    this.ended = false;
  }

  /** Đẩy một khung PCM16; trả về true đúng một lần, ở khung mà bé được coi là đã nói xong. */
  push(pcm: Int16Array): boolean {
    if (this.ended || pcm.length === 0) return false;
    const ms = (pcm.length / this.sampleRate) * 1000;
    let sum = 0;
    for (let i = 0; i < pcm.length; i++) sum += pcm[i]! * pcm[i]!;
    const rms = Math.sqrt(sum / pcm.length);

    this.recent.push(rms);
    const maxFrames = Math.max(1, Math.round(FLOOR_WINDOW_MS / ms));
    if (this.recent.length > maxFrames) this.recent.shift();
    const floor = Math.min(FLOOR_CAP, ...this.recent);
    const isSpeech = rms >= Math.max(SPEECH_MIN_RMS, floor * SPEECH_OVER_FLOOR);

    if (isSpeech) {
      this.speechMs += ms;
      this.silentMs = 0;
      return false;
    }
    if (!this.heardSpeech) return false;
    this.silentMs += ms;
    if (this.silentMs >= this.silenceMs) {
      this.ended = true;
      return true;
    }
    return false;
  }
}
