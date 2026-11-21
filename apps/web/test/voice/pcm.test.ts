// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  base64ToPcm16,
  createDownsampler,
  downsampleToPcm16,
  pcm16ToBase64,
  pcm16ToFloat32,
} from "@/voice/pcm";

describe("PCM", () => {
  it("Float32 48 kHz → PCM16 16 kHz: đúng độ dài", () => {
    const input = new Float32Array(4800).fill(0.25); // 100 ms
    const out = downsampleToPcm16(input, 48000, 16000);
    expect(out).toBeInstanceOf(Int16Array);
    expect(out.length).toBe(1600);
    expect(out[0]).toBe(Math.round(0.25 * 32767));
  });

  it("clamp ngoài [-1, 1] và NaN", () => {
    const input = new Float32Array([2, 2, 2, -3, -3, -3, 1, 1, 1, -1, -1, -1, NaN, NaN, NaN]);
    const out = downsampleToPcm16(input, 48000, 16000);
    expect(Array.from(out)).toEqual([32767, -32768, 32767, -32768, 0]);
  });

  it("downsampler có trạng thái: chunk 20 ms liên tiếp không mất mẫu (48k và 44.1k)", () => {
    for (const rate of [48000, 44100]) {
      const down = createDownsampler(rate, 16000);
      const chunk = Math.round(rate * 0.02);
      let total = 0;
      for (let i = 0; i < 50; i++) total += down(new Float32Array(chunk).fill(0.1)).length; // 1 s
      expect(Math.abs(total - 16000)).toBeLessThanOrEqual(1);
    }
  });

  it("16 kHz → 16 kHz giữ nguyên độ dài", () => {
    expect(downsampleToPcm16(new Float32Array(320), 16000).length).toBe(320);
  });

  it("base64 round-trip little-endian & về Float32", () => {
    const pcm = new Int16Array([0, 1, -1, 32767, -32768, 1234]);
    const b64 = pcm16ToBase64(pcm);
    expect(Array.from(base64ToPcm16(b64))).toEqual(Array.from(pcm));
    // byte đầu của 1 (LE) là 0x01
    expect(atob(pcm16ToBase64(new Int16Array([1]))).charCodeAt(0)).toBe(1);
    const f = pcm16ToFloat32(new Int16Array([-32768, 16384]));
    expect(f[0]).toBe(-1);
    expect(f[1]).toBeCloseTo(0.5, 6);
  });
});
