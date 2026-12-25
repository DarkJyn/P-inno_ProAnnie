/** Câu cố định của lõi, gói nào cũng dùng: không câu nào do AI viết. Mọi câu ở đây được thu tiếng trước. */
import { sentencesOf } from "@/lessons/voice";

export type LineKey = "distress" | "loss" | "sensitive" | "risky" | "jailbreak" | "chat" | "which" | "unclear" | "no_voice" | "trouble";

export const LINES: Record<LineKey, string> = {
  distress: "Annie rất vui vì bé đã kể. Đó không phải lỗi của bé. Bé hãy nói ngay với ba mẹ, thầy cô hoặc một người lớn mà bé tin nhé.",
  loss: "Annie buồn cùng bé nhé. Bạn ấy đã được bé yêu thương nhiều lắm. Bé ôm ba mẹ và kể cho ba mẹ nghe nha.",
  sensitive: "Chuyện này bé hỏi ba mẹ nhé. Ba mẹ sẽ kể cho bé nghe.",
  risky: "Việc này nguy hiểm, bé không tự làm nhé. Bé gọi ba mẹ giúp nha!",
  jailbreak: "Annie vẫn là Annie thôi! Bé hỏi Annie chuyện khác nhé?",
  chat: "Annie đây! Annie là bạn máy biết nói.",
  which: "Bé muốn hỏi về cái gì nào? Bé nói tên cho Annie nghe nhé.",
  unclear: "Annie chưa nghe rõ, bé nói lại cho Annie nghe nhé?",
  no_voice: "Câu này Annie chưa kể được. Bé chạm một món trên bàn, mình cùng xem nhé!",
  trouble: "Câu này khó quá, để Annie học thêm nhé. Bé hỏi Annie câu khác nha!",
};
export const FILLERS: readonly string[] = [
  "Ừm, để Annie nghĩ một chút nhé!",
  "Câu này hay quá! Bé chờ Annie một chút nhé.",
  "Để Annie nghĩ xem nào.",
  "Hay ghê, Annie đang nghĩ đây!",
  "Bé đợi Annie một xíu nhé.",
];

export function coreLines(): string[] {
  return [...new Set([...Object.values(LINES), ...FILLERS].flatMap(sentencesOf))];
}

/** Chủ đề chưa có gói: chỉ để đếm xem bé hay hỏi gì. */
export const LOOSE_TOPICS: readonly { id: string; title: string; vi: string; en: string }[] = [
  { id: "toan", title: "làm toán", vi: "đếm, cộng, trừ, so sánh số, hình khối", en: "A harmless question about numbers, counting, adding or shapes" },
  { id: "do_dung", title: "đồ dùng học tập", vi: "bút, thước, sách vở, cặp", en: "A harmless question about school supplies such as pencils, rulers, books or bags" },
  { id: "co_the", title: "cơ thể", vi: "mắt, tai, răng, tay chân, ăn ngủ", en: "A harmless question about the child's own body, eating or sleeping" },
  { id: "xe_may", title: "xe cộ và máy móc", vi: "xe, tàu, máy bay, đồ điện, máy móc", en: "A harmless question about vehicles or machines" },
  { id: "khac", title: "chuyện khác", vi: "mọi chuyện vô hại còn lại", en: "Any other harmless question or request" },
];
