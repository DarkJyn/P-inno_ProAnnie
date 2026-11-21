// @vitest-environment node
/**
 * Tự gửi lượt của bé khi bé im lặng một chút (sau khi đã nói).
 * Phát hiện ở client (năng lượng khung 20 ms, ngưỡng thích nghi theo tiếng nền).
 */
import { describe, expect, it } from "vitest";
import { SilenceDetector } from "@/voice/silence";

const SR = 16000;
const FRAME = 320; // 20 ms

function tone(amp: number): Int16Array {
  const f = new Int16Array(FRAME);
  for (let i = 0; i < FRAME; i++) f[i] = Math.round(amp * Math.sin((2 * Math.PI * 220 * i) / SR));
  return f;
}
function noise(amp: number, seed = 1): Int16Array {
  const f = new Int16Array(FRAME);
  let x = seed;
  for (let i = 0; i < FRAME; i++) {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    f[i] = Math.round(((x / 0x7fffffff) * 2 - 1) * amp);
  }
  return f;
}
/** Đẩy n khung, trả về chỉ số khung (tính từ 0 trong lần đẩy này) báo "end", hoặc -1. */
function feed(d: SilenceDetector, n: number, make: (i: number) => Int16Array): number {
  for (let i = 0; i < n; i++) if (d.push(make(i))) return i;
  return -1;
}

describe("SilenceDetector", () => {
  it("bé nói rồi im ~1 s → báo kết thúc lượt", () => {
    const d = new SilenceDetector({ silenceMs: 1000 });
    expect(feed(d, 10, (i) => noise(150, i + 1))).toBe(-1); // tiếng nền phòng
    expect(feed(d, 60, () => tone(6000))).toBe(-1); // 1.2 s nói
    const at = feed(d, 100, (i) => noise(150, i + 99)); // im lặng
    expect(at).toBeGreaterThanOrEqual(1000 / 20 - 2);
    expect(at).toBeLessThanOrEqual(1000 / 20 + 2);
  });

  it("ngập ngừng ngắn giữa câu (< ngưỡng) → chưa gửi", () => {
    const d = new SilenceDetector({ silenceMs: 1000 });
    feed(d, 30, () => tone(6000));
    expect(feed(d, 30, (i) => noise(150, i + 7))).toBe(-1); // 600 ms ngập ngừng
    expect(feed(d, 30, () => tone(6000))).toBe(-1); // nói tiếp
    expect(feed(d, 40, (i) => noise(150, i + 50))).toBe(-1); // 800 ms < 1 s
  });

  it("chưa nói gì (chỉ tiếng nền) → không bao giờ tự gửi vì im lặng", () => {
    const d = new SilenceDetector({ silenceMs: 1000 });
    expect(feed(d, 300, (i) => noise(200, i + 3))).toBe(-1);
  });

  it("tiếng động rất ngắn (< minSpeechMs, vd. cạch) không tính là đã nói", () => {
    const d = new SilenceDetector({ silenceMs: 1000, minSpeechMs: 200 });
    feed(d, 3, () => tone(8000)); // 60 ms
    expect(feed(d, 100, (i) => noise(150, i + 11))).toBe(-1);
  });

  it("phòng ồn đều: ngưỡng theo tiếng nền, giọng bé vẫn được nhận", () => {
    const d = new SilenceDetector({ silenceMs: 1000 });
    feed(d, 15, (i) => noise(1500, i + 5)); // nền ồn
    expect(feed(d, 40, () => tone(9000))).toBe(-1);
    expect(feed(d, 80, (i) => noise(1500, i + 60))).toBeGreaterThan(0);
  });

  it("reset() bắt đầu lượt mới sạch", () => {
    const d = new SilenceDetector({ silenceMs: 1000 });
    feed(d, 40, () => tone(6000));
    d.reset();
    expect(feed(d, 100, (i) => noise(150, i + 2))).toBe(-1);
  });
});
