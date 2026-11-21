/**
 * Chuyển đổi PCM thuần (không phụ thuộc trình duyệt) — test được trong Node.
 * Live API: vào PCM16 LE 16 kHz mono; ra PCM16 LE 24 kHz mono.
 */

function clampToInt16(x: number): number {
  if (!(x === x)) return 0; // NaN
  const v = x < -1 ? -1 : x > 1 ? 1 : x;
  return v < 0 ? Math.round(v * 0x8000) : Math.round(v * 0x7fff);
}

/**
 * Bộ hạ mẫu có trạng thái (giữ phần dư giữa các chunk → không bị lệch pha / rơi mẫu
 * khi tỉ lệ không nguyên như 44.1 kHz → 16 kHz). Lọc chống aliasing đơn giản: lấy trung bình
 * các mẫu vào trong mỗi khoảng của một mẫu ra (box filter) — đủ cho giọng nói, chi phí ~0.
 */
export function createDownsampler(inRate: number, outRate = 16000) {
  if (inRate <= 0 || outRate <= 0) throw new Error("sample rate must be > 0");
  const ratio = inRate / outRate;
  let carry: Float32Array = new Float32Array(0);
  let pos = 0; // vị trí (theo mẫu vào, có phần lẻ) của mẫu ra kế tiếp, tính trong `carry+input`

  return function process(input: Float32Array): Int16Array {
    if (ratio === 1) {
      const out = new Int16Array(input.length);
      for (let i = 0; i < input.length; i++) out[i] = clampToInt16(input[i]!);
      return out;
    }
    const buf = carry.length ? concat(carry, input) : input;
    const count = Math.max(0, Math.floor((buf.length - pos) / ratio));
    const out = new Int16Array(count);
    for (let o = 0; o < count; o++) {
      const start = pos + o * ratio;
      const end = start + ratio;
      const i0 = Math.floor(start);
      const i1 = Math.min(buf.length, Math.max(i0 + 1, Math.floor(end)));
      let sum = 0;
      for (let i = i0; i < i1; i++) sum += buf[i]!;
      out[o] = clampToInt16(sum / (i1 - i0));
    }
    const consumed = pos + count * ratio;
    const keepFrom = Math.floor(consumed);
    carry = buf.slice(keepFrom);
    pos = consumed - keepFrom;
    return out;
  };
}

/** Hạ mẫu một lần (không trạng thái). 48 kHz → 16 kHz: độ dài ra = floor(n / 3). */
export function downsampleToPcm16(input: Float32Array, inRate: number, outRate = 16000): Int16Array {
  return createDownsampler(inRate, outRate)(input);
}

export function floatToPcm16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) out[i] = clampToInt16(input[i]!);
  return out;
}

export function pcm16ToFloat32(pcm: Int16Array): Float32Array {
  const out = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) out[i] = pcm[i]! / 0x8000;
  return out;
}

/** Int16 → base64 (little-endian, độc lập endianness của máy). */
export function pcm16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < pcm.length; i++) view.setInt16(i * 2, pcm[i]!, true);
  return bytesToBase64(bytes);
}

/** base64 PCM16 LE → Int16. */
export function base64ToPcm16(b64: string): Int16Array {
  const bytes = base64ToBytes(b64);
  const n = bytes.length >> 1;
  const out = new Int16Array(n);
  const view = new DataView(bytes.buffer, bytes.byteOffset, n * 2);
  for (let i = 0; i < n; i++) out[i] = view.getInt16(i * 2, true);
  return out;
}

function concat(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(a.length + b.length);
  out.set(a, 0);
  out.set(b, a.length);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH) as unknown as number[]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
