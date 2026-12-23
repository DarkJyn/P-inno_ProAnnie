import type { Lesson, LessonStep } from "@proannie/contracts";

type Step = [id: string, say: string, hints: [string, string], praise: string];

/** Bài vẽ: mỗi bước là một bước hình trong drawGuides, bé vẽ theo trên giấy. */
function drawing(id: string, title: string, picture: string, intro: string, steps: Step[], ending: string): Lesson {
  return {
    id, title, picture, intro, ending,
    ageBands: ["4-5", "5-6", "lop1", "lop2"],
    kind: "hands",
    materials: [{ say: "Bé lấy một tờ giấy và một cây bút màu nhé.", picture: "crayon" }],
    steps: steps.map(([sid, say, hints, praise], i): LessonStep => ({
      id: sid, say, hints, praise, pace: "slow", picture, show: { type: "guide", guideId: id, step: i },
    })),
    risk: "green",
    origin: "handmade",
    review: { status: "auto", checks: "test/lessons/content.test.ts" },
    sources: ["src/howto/drawGuides.ts"],
  };
}

export const CAT_LESSON = drawing("cat", "Vẽ con mèo", "cat", "Mình cùng vẽ một con mèo nhé!", [
  ["head", "Bé vẽ một hình tròn thật to làm đầu mèo nhé.", ["Bé đưa bút đi một vòng, rồi về chỗ cũ.", "Hình tròn méo một chút cũng dễ thương lắm."], "Bé cố gắng giỏi quá!"],
  ["ears", "Bé vẽ hai cái tai nhọn ở trên đầu nhé.", ["Tai mèo giống như hai mái nhà nhỏ.", "Bé vẽ đi lên, rồi vẽ đi xuống."], "Bé chăm chỉ quá!"],
  ["eyes", "Bé chấm hai chấm tròn làm mắt mèo nhé.", ["Hai chấm nằm ở giữa hình tròn.", "Bé chấm bút rồi xoay nhẹ một vòng."], "Bé tập trung ghê!"],
  ["mouth", "Bé vẽ cái mũi nhỏ, rồi vẽ miệng mèo cười nhé.", ["Mũi mèo là hình tam giác bé xíu.", "Miệng mèo là hai nét cong ở dưới mũi."], "Bé kiên nhẫn quá!"],
  ["whiskers", "Bé vẽ râu mèo, mỗi bên hai nét dài nhé.", ["Bé kéo bút từ má ra ngoài.", "Vẽ bên này xong, mình vẽ bên kia."], "Bé chịu khó quá!"],
], "Mình vẽ xong hết các bước rồi! Bé tô màu cho mèo nhé.");

export const HOUSE_LESSON = drawing("house", "Vẽ ngôi nhà", "house", "Mình cùng vẽ một ngôi nhà nhé!", [
  ["wall", "Bé vẽ một hình vuông to ở giữa tờ giấy nhé.", ["Bé vẽ bốn nét thẳng nối vào nhau.", "Nét hơi cong một chút cũng được nha."], "Bé cố gắng giỏi quá!"],
  ["roof", "Bé vẽ mái nhà nhọn ở trên hình vuông nhé.", ["Mái nhà là hình tam giác.", "Bé vẽ đi lên, rồi vẽ đi xuống."], "Bé chăm chỉ quá!"],
  ["door", "Bé vẽ cái cửa ở phía dưới ngôi nhà nhé.", ["Cửa là một hình cao cao, chạm xuống đất.", "Bé vẽ ba nét: lên, sang ngang, rồi xuống."], "Bé kiên nhẫn quá!"],
  ["window", "Bé vẽ một ô cửa sổ nhỏ cạnh cái cửa nhé.", ["Cửa sổ là một hình vuông bé xíu.", "Bé vẽ cửa sổ ở phía trên cửa nhé."], "Bé tập trung ghê!"],
  ["sun", "Bé vẽ ông mặt trời ở trên trời nhé.", ["Bé vẽ hình tròn nhỏ ở góc giấy.", "Bé thêm vài nét ngắn làm tia nắng."], "Bé chịu khó quá!"],
], "Mình vẽ xong hết các bước rồi! Bé tô màu cho ngôi nhà nhé.");
