/**
 * Nhịp của một lần làm mẫu. Chạy theo đồng hồ thật (không đếm khung hình) và kết thúc bằng setTimeout,
 * nên máy giật, tab ẩn hay vòng vẽ dừng thì bài học vẫn đi tiếp.
 */
export class DemoClock {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private startedAt = 0;
  private total = 0;
  private cue: number | null = null;

  constructor(private readonly onEnd: (cue: number) => void) {}

  get running(): boolean {
    return this.cue !== null;
  }

  start(cue: number, ms: number): void {
    this.stop();
    this.cue = cue;
    this.total = ms;
    this.startedAt = performance.now();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.cue = null;
      this.onEnd(cue);
    }, ms);
  }

  /** Số ms đã trôi; xong rồi thì trả đúng tổng thời gian. */
  elapsed(): number {
    return this.cue === null ? this.total : Math.min(this.total, performance.now() - this.startedAt);
  }

  stop(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.cue = null;
  }
}

/** Máy bật "giảm chuyển động": hiện kết quả ngay, chờ một nhịp rồi báo xong. */
export const STILL_MS = 700;
export const SLOW_FACTOR = 1.7;

export interface Beat {
  start: number;
  dur: number;
  length: number;
}
export interface DrawPlan {
  lead: number;
  beats: Beat[];
  /** Lúc nét cuối xong, cây sáp bắt đầu rời giấy. */
  done: number;
  total: number;
}

/** Tốc độ vẽ: `reach` là số đơn vị dài mỗi giây, cùng đơn vị với độ dài nét. */
export function planDrawing(lengths: readonly number[], reach: number, slow: boolean, delay = 0): DrawPlan {
  const k = slow ? SLOW_FACTOR : 1;
  const gap = 520 * k;
  const lead = delay + 950;
  let t = lead;
  const beats = lengths.map((length, i) => {
    if (i) t += gap;
    const dur = Math.max(560, (length / reach) * 1000) * k;
    const beat = { start: t, dur, length };
    t += dur;
    return beat;
  });
  return { lead, beats, done: t, total: t + 950 };
}
