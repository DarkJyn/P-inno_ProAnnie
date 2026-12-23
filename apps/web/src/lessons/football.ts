import type { AnnieAction, Lesson, LessonStep } from "@proannie/contracts";

const step = (id: string, action: AnnieAction, picture: string, say: string, hints: [string, string], praise: string): LessonStep => ({
  id, say, hints, praise, pace: "quick", picture, show: { type: "annie", action },
});

export const FOOTBALL_LESSON: Lesson = {
  id: "football",
  title: "Đá bóng",
  picture: "ball",
  ageBands: ["4-5", "5-6", "lop1", "lop2"],
  kind: "body",
  intro: "Mình cùng đá bóng nhé!",
  materials: [
    { say: "Bé lấy một quả bóng mềm nhé.", picture: "ball" },
    { say: "Bé đặt ba lô làm khung thành nhé.", picture: "backpack" },
  ],
  steps: [
    step("space", "wait", "house", "Bé tìm chỗ rộng, dọn đồ chơi sang một bên nhé.", ["Bé dang hai tay, không chạm vào gì là được.", "Bé nhờ ba mẹ dọn cùng nhé."], "Bé gọn gàng quá!"),
    step("balance", "balance", "leg", "Bé đứng bằng một chân giống Annie nhé.", ["Bé dang hai tay ra như máy bay.", "Bé vịn tay vào tường cũng được."], "Bé cố gắng giỏi quá!"),
    step("touch", "kick", "foot", "Bé đứng cạnh bóng, đẩy nhẹ bằng má trong bàn chân.", ["Má trong là phía có ngón chân cái.", "Bé chạm bóng nhẹ thôi, bóng lăn chậm."], "Bé khéo chân ghê!"),
    step("kick", "kick", "ball", "Bé đá nhẹ cho bóng lăn tới ba lô nhé.", ["Bé nhìn vào quả bóng, rồi mới đá.", "Bé đứng gần ba lô hơn một chút nhé."], "Bé chơi hăng quá!"),
    step("cheer", "cheer", "happy", "Bé giơ hai tay, nhảy lên ăn mừng nào!", ["Bé giơ tay thật cao nhé.", "Bé vẫy tay cũng là ăn mừng đấy."], "Vui quá đi!"),
  ],
  ending: "Hôm nay bé vận động thật nhiều! Bé uống nước nhé.",
  risk: "green",
  origin: "handmade",
  review: { status: "auto", checks: "test/lessons/content.test.ts" },
  sources: [],
};
