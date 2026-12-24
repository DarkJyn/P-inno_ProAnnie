/** Đọc số từ `data` (mọi tên khóa model hay dùng) và từ câu chữ. */
import { tokens } from "./vocab";

export const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

const WORDS: Record<string, number> = { một: 1, hai: 2, ba: 3, bốn: 4, tư: 4, năm: 5, sáu: 6, bảy: 7, tám: 8, chín: 9, mười: 10 };

export function numberOf(word: string): number | null {
  if (/^\d+$/.test(word)) return Number(word);
  return Object.hasOwn(WORDS, word) ? WORDS[word]! : null;
}

/** Các số trong câu: chữ số trước; không có chữ số nào mới đọc số viết bằng chữ. */
export function numbersIn(text: unknown): number[] {
  const words = tokens(text);
  const digits = words.filter((w) => /^\d+$/.test(w)).map(Number);
  return digits.length ? digits : words.map(numberOf).filter((n): n is number => n !== null);
}

export function asInt(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && /^\s*-?\d+\s*$/.test(v) ? Number(v) : NaN;
  return Number.isInteger(n) ? n : null;
}

export function pick(data: Record<string, unknown>, ...names: string[]): number | null {
  for (const name of names) {
    const n = asInt(data[name]);
    if (n !== null) return n;
  }
  return null;
}
