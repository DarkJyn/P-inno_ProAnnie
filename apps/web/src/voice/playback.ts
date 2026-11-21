/**
 * Hàng đợi phát PCM liền mạch (gapless). AudioContext được inject qua interface tối thiểu
 * để test trong Node bằng context giả.
 *
 * - Mỗi chunk được hẹn giờ `start(nextTime)` nối đuôi chunk trước → không hở, không chồng.
 * - `interrupt()` dừng NGAY mọi source đang phát/đã hẹn (stop() đồng bộ) và xoá hàng đợi;
 *   dùng khi server báo `interrupted` (bé ngắt lời) — mục tiêu ≤ 100 ms (thực tế ~1 render quantum).
 */

export interface AudioBufferLike {
  getChannelData(channel: number): Float32Array;
}

export interface AudioBufferSourceLike {
  buffer: AudioBufferLike | null;
  onended: ((this: unknown, ev: Event) => unknown) | null;
  connect(destination: never): unknown;
  start(when?: number): void;
  stop(when?: number): void;
  disconnect(): void;
}

export interface AudioContextLike {
  readonly currentTime: number;
  readonly destination: unknown;
  createBuffer(numberOfChannels: number, length: number, sampleRate: number): AudioBufferLike;
  createBufferSource(): AudioBufferSourceLike;
}

export interface PlaybackQueueOptions {
  sampleRate?: number;
  /** Độ trễ an toàn trước chunk đầu tiên (giây) để tránh rè khi bắt đầu. */
  leadSeconds?: number;
  onPlayingChange?: (playing: boolean) => void;
  onInterrupted?: () => void;
  /**
   * Nút đích để nối source (mặc định `ctx.destination`). Phiên live truyền một
   * MediaStreamAudioDestinationNode phát qua thẻ <audio> để khử vọng (AEC) của trình duyệt
   * có tín hiệu tham chiếu — xem output.ts.
   */
  destination?: unknown;
}

export class PlaybackQueue {
  private readonly ctx: AudioContextLike;
  private readonly sampleRate: number;
  private readonly lead: number;
  private readonly opts: PlaybackQueueOptions;
  private active = new Set<AudioBufferSourceLike>();
  private nextTime = 0;
  private playing = false;
  private dest: unknown;

  constructor(ctx: AudioContextLike, opts: PlaybackQueueOptions = {}) {
    this.ctx = ctx;
    this.opts = opts;
    this.sampleRate = opts.sampleRate ?? 24000;
    this.lead = opts.leadSeconds ?? 0.01;
    this.dest = opts.destination ?? ctx.destination;
  }

  /** Đổi nút đích cho các chunk sau (vd: thẻ <audio> bị chặn autoplay → về ctx.destination). */
  setDestination(dest: unknown): void {
    this.dest = dest;
  }

  /** Số chunk đang phát hoặc đã hẹn giờ. */
  get pending(): number {
    return this.active.size;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  /** Lượng audio còn lại (giây) chưa phát xong. */
  get bufferedSeconds(): number {
    return Math.max(0, this.nextTime - this.ctx.currentTime);
  }

  enqueue(samples: Float32Array): void {
    if (samples.length === 0) return;
    const buffer = this.ctx.createBuffer(1, samples.length, this.sampleRate);
    buffer.getChannelData(0).set(samples);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.dest as never);

    const now = this.ctx.currentTime;
    const startAt = Math.max(now + (this.active.size === 0 ? this.lead : 0), this.nextTime);
    this.nextTime = startAt + samples.length / this.sampleRate;

    src.onended = () => {
      if (!this.active.delete(src)) return;
      safeDisconnect(src);
      if (this.active.size === 0) this.setPlaying(false);
    };
    this.active.add(src);
    src.start(startAt);
    this.setPlaying(true);
  }

  /** Xoá hàng đợi ngay (barge-in) và báo `interrupted`. */
  interrupt(): void {
    this.clear();
    this.opts.onInterrupted?.();
  }

  /** Dừng & xoá hàng đợi mà không phát sự kiện interrupted (dùng khi stop()). */
  clear(): void {
    for (const src of this.active) {
      src.onended = null;
      try {
        src.stop();
      } catch {
        /* source chưa start hoặc đã dừng */
      }
      safeDisconnect(src);
    }
    this.active.clear();
    this.nextTime = 0;
    this.setPlaying(false);
  }

  private setPlaying(p: boolean) {
    if (this.playing === p) return;
    this.playing = p;
    this.opts.onPlayingChange?.(p);
  }
}

function safeDisconnect(src: AudioBufferSourceLike) {
  try {
    src.disconnect();
  } catch {
    /* ignore */
  }
}
