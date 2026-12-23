import type { Lesson, LessonStep } from "@proannie/contracts";

const step = (id: string, guideStep: number, say: string, hints: [string, string], praise: string, adult?: true): LessonStep => ({
  id, say, hints, praise, pace: "slow", picture: "star", show: { type: "guide", guideId: "star", step: guideStep }, ...(adult ? { adult } : {}),
});

/** Hình dùng STAR_GUIDE (10 bước) gộp còn 7; `show.step` là bước hình dừng lại. */
export const STAR_LESSON: Lesson = {
  id: "star",
  title: "Gấp ngôi sao",
  picture: "star",
  ageBands: ["4-5", "5-6", "lop1", "lop2"],
  kind: "hands",
  intro: "Mình cùng gấp một ngôi sao giấy nhé!",
  materials: [{ say: "Ba mẹ cắt giúp dải giấy dài ba mươi phân, rộng một phân rưỡi nhé.", picture: "rectangle", adult: true, guide: { guideId: "star", step: 0 } }],
  steps: [
    step("strip", 0, "Bé đặt dải giấy nằm ngang trước mặt nhé.", ["Bé vuốt nhẹ cho giấy thẳng ra.", "Dải giấy nằm dài như con đường ấy."], "Bé chịu khó quá!", true),
    step("loop", 2, "Bé uốn một đầu giấy thành vòng nhỏ, luồn đầu ngắn qua vòng.", ["Giống như mình thắt một cái nút.", "Bé giữ vòng tròn, ba mẹ luồn giấy giúp nhé."], "Bé kiên nhẫn quá!", true),
    step("knot", 3, "Bé kéo nhẹ hai đầu giấy cho nút phẳng lại.", ["Bé kéo từ từ thôi, giấy mỏng lắm.", "Bé lấy ngón tay vuốt cho nút phẳng."], "Bé cố gắng giỏi quá!", true),
    step("tuck", 4, "Bé gập đầu giấy ngắn, giấu vào trong nhé.", ["Đầu ngắn là đầu bé xíu bên này.", "Bé gập nó lại như gấp chăn."], "Bé cố gắng nhiều quá!"),
    step("wrap", 6, "Bé quấn dải giấy dài quanh nút, quấn mãi nhé.", ["Bé quấn sát theo cạnh giấy.", "Quấn một vòng, rồi thêm một vòng nữa."], "Bé quấn thật chăm chỉ!"),
    step("close", 7, "Còn đuôi giấy ngắn, bé nhét vào khe nhé.", ["Bé tìm khe nhỏ giữa hai lớp giấy.", "Bé nhờ ba mẹ mở khe giấy ra giúp nhé."], "Bé tập trung ghê!", true),
    step("puff", 9, "Bé ấn nhẹ từng cạnh cho ngôi sao phồng lên.", ["Bé cầm hai góc, ấn vào ở giữa.", "Bé nhờ ba mẹ giữ ngôi sao, mình ấn từng cạnh một."], "Bé làm từng chút một, giỏi quá!", true),
  ],
  ending: "Mình làm xong hết các bước rồi! Annie vui quá!",
  risk: "green",
  origin: "handmade",
  review: { status: "auto", checks: "test/lessons/content.test.ts" },
  sources: ["src/howto/mockGuides.ts (STAR_GUIDE)"],
};
