import type { AnnieAction, Lesson, LessonStep } from "@proannie/contracts";

const step = (id: string, action: AnnieAction, picture: string, say: string, hints: [string, string], praise: string): LessonStep => ({
  id, say, hints, praise, pace: "slow", adult: true, picture, show: { type: "annie", action },
});

/**
 * Bài VÀNG: chỉ chuẩn bị trước khi lên xe, luôn có người lớn. Bản nháp, chờ chủ dự án duyệt nên không lên production.
 * Duyệt xong thì đổi review thành { status: "reviewed", by, date }.
 */
export const BIKE_LESSON: Lesson = {
  id: "bike",
  title: "Chuẩn bị đi xe đạp",
  picture: "bike",
  ageBands: ["4-5", "5-6", "lop1", "lop2"],
  kind: "prepare",
  intro: "Mình tập chuẩn bị đi xe đạp nhé! Bé gọi ba mẹ tới cùng nào.",
  materials: [
    { say: "Bé gọi ba mẹ tới ngồi cùng nhé.", picture: "adult", adult: true },
    { say: "Bé nhờ ba mẹ lấy mũ bảo hiểm nhé.", picture: "backpack", adult: true },
  ],
  steps: [
    step("helmet", "helmet", "girl", "Bé đội mũ, nhờ ba mẹ cài quai giúp nhé.", ["Mũ nằm ngay ngắn, che trán của bé.", "Ba mẹ xem quai vừa chưa giúp bé nhé."], "Bé cẩn thận quá!"),
    step("balance", "balance", "leg", "Bé tập đứng một chân, ba mẹ đứng cạnh nhé.", ["Bé dang hai tay ra hai bên.", "Bé nắm tay ba mẹ cho vững nhé."], "Bé cố gắng giỏi quá!"),
    step("brake", "brake", "hand", "Bé bóp hai tay lại, giống như bóp phanh xe.", ["Bé nắm tay lại từ từ nhé.", "Ba mẹ chỉ cho bé phanh trên xe nhé."], "Bé chăm tập quá!"),
    step("stop", "wait", "traffic-light", "Khi ba mẹ nói dừng, bé bóp phanh và đứng yên nhé.", ["Bé nhờ ba mẹ nói dừng thử nhé.", "Nghe tiếng dừng là mình đứng yên."], "Bé lắng nghe giỏi quá!"),
    step("outside", "cheer", "family", "Giờ bé cất máy, ra ngoài tập cùng ba mẹ nhé.", ["Ba mẹ chọn chỗ không có xe cộ nhé.", "Ba mẹ luôn đi sát bên bé nhé."], "Bé sẵn sàng rồi!"),
  ],
  ending: "Chúc bé tập xe thật vui cùng ba mẹ!",
  risk: "yellow",
  origin: "handmade",
  review: { status: "draft" },
  sources: [],
};
