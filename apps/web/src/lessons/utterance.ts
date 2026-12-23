/** Cắt một câu nói ngắn từ dòng PCM của mic. Thuần, test được. */
import { SilenceDetector } from "@/voice/silence";
import { EnergySpeechGate } from "@/voice/speechGate";
import { COMMAND_MAX_SAMPLES, COMMAND_RATE } from "./command";

/** Giữ lại đoạn ngay trước lúc phát hiện tiếng nói, để không mất phụ âm đầu. */
const PREROLL = Math.round(0.5 * COMMAND_RATE);

export class UtteranceCutter {
  private gate = new EnergySpeechGate({ minSpeechMs: 160 });
  private end = new SilenceDetector({ silenceMs: 600, minSpeechMs: 120 });
  private frames: Int16Array[] = [];
  private size = 0;
  private open = false;

  reset(): void {
    this.gate.reset();
    this.end.reset();
    this.frames = [];
    this.size = 0;
    this.open = false;
  }

  /** Trả về cả câu ở khung mà người nói dừng; câu quá dài thì bỏ. */
  push(pcm: Int16Array): Int16Array | null {
    this.frames.push(pcm);
    this.size += pcm.length;
    if (!this.open) {
      while (this.size - this.frames[0]!.length >= PREROLL) this.size -= this.frames.shift()!.length;
      if (!this.gate.push(pcm)) return null;
      this.open = true;
      this.end.reset();
      for (const f of this.frames) this.end.push(f);
      return null;
    }
    const ended = this.end.push(pcm);
    // Quá dài: vẫn chờ tới lúc im rồi mới nghe câu mới, nhưng không giữ âm thanh nữa.
    if (this.size > COMMAND_MAX_SAMPLES) this.frames = [];
    if (!ended) return null;
    const whole = this.size <= COMMAND_MAX_SAMPLES ? this.frames : null;
    let out: Int16Array | null = null;
    if (whole) {
      out = new Int16Array(this.size);
      let at = 0;
      for (const f of whole) {
        out.set(f, at);
        at += f.length;
      }
    }
    this.reset();
    return out;
  }
}
