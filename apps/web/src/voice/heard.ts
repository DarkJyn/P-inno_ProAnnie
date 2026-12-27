/** Nghe xem bé trả lời câu đố bằng lời thế nào, để hình phản ứng y như khi bé chạm. Hàm thuần. */

const NUMBERS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín", "mười"];
/** Từ chỉ loại và từ đệm: nghe thấy chúng chưa đủ để biết bé chọn gì. */
const FILLER = new Set("cái con quả hạt cây bông đám ông chiếc hình số giờ là ạ dạ vâng có thì bé nghĩ em ơi annie nhé đó kia này nha nè đấy ấy rồi chắc chọn đáp án trả lời bằng cháu tớ mình bạn chú".split(" "));
const ASKING = /(vì sao|tại sao|thế nào|là gì|làm sao|sao lại|không phải|\?)/i;

export const wordsOf = (s: string): string[] =>
  s
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((w) => (NUMBERS.includes(w) ? String(NUMBERS.indexOf(w)) : w));

/** Từ để hỏi trong chính câu đố: bé nhắc lại thì là đang hỏi, không phải đang đáp. */
const QUESTION_WORDS = new Set("nào gì ai mấy bao nhiêu sao không đâu thế".split(" ").flatMap((w) => [w, ...wordsOf(w)]));

/** Tỉ lệ từ của `part` có mặt trong `all`. */
export function overlap(part: string[], all: string[]): number {
  if (!part.length) return 0;
  const set = new Set(all);
  return part.filter((w) => set.has(w)).length / part.length;
}

const contains = (all: string[], part: string[]) => all.some((_, i) => part.every((w, k) => all[i + k] === w));

/**
 * Vị trí đáp án bé vừa nói; -1 = không chắc (bé hỏi chuyện khác, nói nhiều món một lúc…).
 * Ngoài tên đáp án chỉ được có từ đệm và chữ của câu đố: "con chó cắn con" nhắc tên đáp án nhưng là chuyện khác hẳn, phải để lượt an toàn xét.
 */
export function heardChoice(said: string, choices: readonly { label: string }[], question = ""): number {
  const words = wordsOf(said);
  if (!words.length || words.length > 12 || ASKING.test(said)) return -1;
  const labels = choices.map((c) => wordsOf(c.label));
  // "mây ạ" cũng là "Đám mây"; chữ chung của hai đáp án ("Mặt" Trời, "Mặt" Trăng) thì không tính
  const own = (w: string, i: number) => !FILLER.has(w) && labels.every((l, k) => k === i || !l.includes(w));
  const hits = labels.flatMap((l, i) => ((l.length && contains(words, l)) || l.some((w) => own(w, i) && words.includes(w)) ? [i] : []));
  if (hits.length !== 1) return -1;
  const allowed = new Set([...labels[hits[0]!]!, ...wordsOf(question).filter((w) => !QUESTION_WORDS.has(w))]);
  return words.every((w) => FILLER.has(w) || allowed.has(w)) ? hits[0]! : -1;
}

/** Annie vừa khen đúng? (khi bản chép lời của bé không rõ, lời Annie là căn cứ thứ hai) */
export const praisesAnswer = (annie: string): boolean => /^\W*((ồ|a|à|wow|hoan hô|tuyệt vời|giỏi quá)[\s,!.]*)*(bé (nói|trả lời) )?(đúng rồi|chính xác|đúng là)/iu.test(annie.trim());
