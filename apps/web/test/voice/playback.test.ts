// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { PlaybackQueue, type AudioContextLike } from "@/voice/playback";

class FakeSource {
  buffer: { getChannelData(c: number): Float32Array } | null = null;
  onended: (() => void) | null = null;
  startedAt: number | null = null;
  stopped = false;
  connect = vi.fn();
  disconnect = vi.fn();
  start(when = 0) {
    this.startedAt = when;
  }
  stop() {
    this.stopped = true;
  }
  end() {
    this.onended?.();
  }
}

function fakeCtx() {
  const sources: FakeSource[] = [];
  const ctx = {
    currentTime: 1,
    destination: {},
    createBuffer: (_ch: number, len: number) => {
      const data = new Float32Array(len);
      return { getChannelData: () => data };
    },
    createBufferSource: () => {
      const s = new FakeSource();
      sources.push(s);
      return s;
    },
  };
  return { ctx: ctx as unknown as AudioContextLike & { currentTime: number }, sources };
}

describe("PlaybackQueue", () => {
  it("xếp các chunk nối đuôi liền mạch (gapless) ở 24 kHz", () => {
    const { ctx, sources } = fakeCtx();
    const q = new PlaybackQueue(ctx, { sampleRate: 24000, leadSeconds: 0.01 });
    q.enqueue(new Float32Array(2400)); // 100 ms
    q.enqueue(new Float32Array(1200)); // 50 ms
    q.enqueue(new Float32Array(0)); // bỏ qua
    expect(sources).toHaveLength(2);
    expect(sources[0]!.startedAt).toBeCloseTo(1.01, 6);
    expect(sources[1]!.startedAt).toBeCloseTo(1.11, 6);
    expect(q.pending).toBe(2);
    expect(q.bufferedSeconds).toBeCloseTo(0.16, 6);
  });

  it("báo playing true/false theo hàng đợi", () => {
    const { ctx, sources } = fakeCtx();
    const onPlayingChange = vi.fn();
    const q = new PlaybackQueue(ctx, { onPlayingChange });
    q.enqueue(new Float32Array(240));
    q.enqueue(new Float32Array(240));
    expect(onPlayingChange).toHaveBeenLastCalledWith(true);
    sources[0]!.end();
    expect(q.isPlaying).toBe(true);
    sources[1]!.end();
    expect(q.isPlaying).toBe(false);
    expect(onPlayingChange.mock.calls.map((c) => c[0])).toEqual([true, false]);
  });

  it("interrupt() dừng ngay mọi source, xoá hàng đợi và phát interrupted", () => {
    const { ctx, sources } = fakeCtx();
    const onInterrupted = vi.fn();
    const onPlayingChange = vi.fn();
    const q = new PlaybackQueue(ctx, { onInterrupted, onPlayingChange });
    for (let i = 0; i < 5; i++) q.enqueue(new Float32Array(480));
    q.interrupt();
    expect(sources.every((s) => s.stopped)).toBe(true);
    expect(q.pending).toBe(0);
    expect(q.isPlaying).toBe(false);
    expect(q.bufferedSeconds).toBe(0);
    expect(onInterrupted).toHaveBeenCalledTimes(1);
    expect(onPlayingChange).toHaveBeenLastCalledWith(false);

    // chunk mới sau khi ngắt bắt đầu lại từ "bây giờ", không nối sau hàng đợi cũ
    ctx.currentTime = 2;
    q.enqueue(new Float32Array(240));
    expect(sources[5]!.startedAt).toBeCloseTo(2.01, 6);
  });

  it("clear() không phát interrupted", () => {
    const { ctx } = fakeCtx();
    const onInterrupted = vi.fn();
    const q = new PlaybackQueue(ctx, { onInterrupted });
    q.enqueue(new Float32Array(240));
    q.clear();
    expect(onInterrupted).not.toHaveBeenCalled();
    expect(q.pending).toBe(0);
  });
});
