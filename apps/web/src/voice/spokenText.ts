/**
 * Phụ đề đi cùng giọng: Gemini gửi chữ và tiếng nhanh hơn loa đọc vài giây, nên chỉ hiện tới từ loa đang đọc.
 * Gemini không cho mốc giờ từng từ; ước theo tỉ lệ chữ / tiếng của cả đoạn, đủ khít với câu ngắn.
 */
/** Tốc độ đọc của Annie khi chưa biết cả đoạn dài bao nhiêu (chữ cái mỗi giây). */
const CPS = 15;

export class SpokenText {
  private audio = 0;
  private shown = 0;
  private complete = false;
  text = "";

  reset(): void {
    this.text = "";
    this.audio = this.shown = 0;
    this.complete = false;
  }

  addText(chunk: string): void {
    this.text += chunk;
  }

  addAudio(seconds: number): void {
    this.audio += seconds;
  }

  /** Đã nhận đủ chữ và tiếng của đoạn. */
  finish(): void {
    this.complete = true;
  }

  /** Phần bé đã nghe, cắt tròn từ. `left`: số giây tiếng còn chờ trong loa. */
  heard(left: number): string {
    if (this.audio === 0 || (this.complete && left <= 0)) this.shown = this.text.length;
    else {
      const total = this.complete ? this.audio : Math.max(this.audio, this.text.length / CPS);
      const at = Math.min(this.text.length, Math.floor((this.text.length * Math.max(0, this.audio - left)) / total));
      if (at > 0) {
        const end = this.text.slice(at).search(/\s/);
        // từ cuối chưa có dấu cách theo sau thì có thể còn dở: chờ mẩu sau
        const cut = end >= 0 ? at + end : this.complete ? this.text.length : this.text.lastIndexOf(" ", at);
        this.shown = Math.max(this.shown, cut);
      }
    }
    return this.text.slice(0, this.shown);
  }
}

/** Gemini đôi khi gửi cả chục giây im lặng trong một đoạn: rút mỗi khoảng lặng còn tối đa nửa giây. */
export class SilenceTrim {
  private quiet = 0;
  constructor(
    private readonly rate: number,
    private readonly maxSeconds = 0.5,
    private readonly floor = 0.008,
  ) {}

  reset(): void {
    this.quiet = 0;
  }

  push(samples: Float32Array): Float32Array {
    const win = Math.round(this.rate / 100);
    const out = new Float32Array(samples.length);
    let n = 0;
    for (let i = 0; i < samples.length; i += win) {
      const part = samples.subarray(i, i + win);
      let peak = 0;
      for (const v of part) peak = Math.max(peak, Math.abs(v));
      this.quiet = peak > this.floor ? 0 : this.quiet + part.length;
      if (this.quiet > this.maxSeconds * this.rate) continue;
      out.set(part, n);
      n += part.length;
    }
    return n === samples.length ? samples : out.subarray(0, n);
  }
}
