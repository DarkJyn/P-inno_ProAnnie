/** Cắt một file đọc nhiều câu: cắt nhỏ ở mọi khoảng lặng, rồi (sau khi đã chép chữ từng mảnh) ghép mảnh thành câu theo chữ. */
const STEP_MS = 10;
const QUIET_RMS = 150;
const MIN_GAP = 7; // 70 ms

/** Các mảnh [đầu, cuối) tính bằng mẫu; phần im giữa hai mảnh không thuộc mảnh nào. */
export function fragments(pcm: Int16Array, rate: number): [number, number][] {
  const W = Math.round((rate * STEP_MS) / 1000);
  const out: [number, number][] = [];
  let start = -1;
  let last = -1;
  for (let i = 0; i * W + W <= pcm.length; i++) {
    let s = 0;
    for (let q = 0; q < W; q++) s += pcm[i * W + q]! ** 2;
    if (Math.sqrt(s / W) < QUIET_RMS) continue;
    if (start < 0) start = i;
    else if (i - last > MIN_GAP) {
      out.push([start * W, (last + 1) * W]);
      start = i;
    }
    last = i;
  }
  if (start >= 0) out.push([start * W, (last + 1) * W]);
  return out;
}

export const words = (s: string) => s.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean);

/** Tỉ lệ từ khớp đúng thứ tự (LCS / độ dài lớn hơn). */
export function likeness(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const d = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i]![j] = a[i - 1] === b[j - 1] ? d[i - 1]![j - 1]! + 1 : Math.max(d[i - 1]![j]!, d[i]![j - 1]!);
  return d[a.length]![b.length]! / Math.max(a.length, b.length);
}

/** Với mỗi câu: đoạn mảnh [from, to) khớp nhất theo thứ tự; null nếu câu đó không tách riêng ra được. */
export function align(heard: string[], lines: string[]): ({ from: number; to: number; score: number } | null)[] {
  const H = heard.map(words);
  const L = lines.map(words);
  const best = Array.from({ length: L.length + 1 }, () => new Array<number>(H.length + 1).fill(0));
  const pick = Array.from({ length: L.length + 1 }, () => new Array<number>(H.length + 1).fill(-1)); // -1 bỏ câu, -2 bỏ mảnh, ≥0 = from
  for (let k = 0; k <= L.length; k++) {
    for (let j = 0; j <= H.length; j++) {
      if (k === 0) {
        pick[k]![j] = -2;
        continue;
      }
      best[k]![j] = best[k - 1]![j]!;
      if (j > 0 && best[k]![j - 1]! > best[k]![j]!) {
        best[k]![j] = best[k]![j - 1]!;
        pick[k]![j] = -2;
      }
      for (let i = j - 1; i >= Math.max(0, j - 10); i--) {
        const s = likeness(H.slice(i, j).flat(), L[k - 1]!);
        if (s >= 0.8 && best[k - 1]![i]! + s > best[k]![j]!) {
          best[k]![j] = best[k - 1]![i]! + s;
          pick[k]![j] = i;
        }
      }
    }
  }
  const out: ({ from: number; to: number; score: number } | null)[] = lines.map(() => null);
  for (let k = L.length, j = H.length; k > 0; ) {
    const p = pick[k]![j]!;
    if (p === -2) j--;
    else {
      if (p >= 0) {
        out[k - 1] = { from: p, to: j, score: likeness(H.slice(p, j).flat(), L[k - 1]!) };
        j = p;
      }
      k--;
    }
  }
  return out;
}
