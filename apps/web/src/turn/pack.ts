/** [THỬ NGHIỆM] Gói chủ đề "Thiên nhiên": bài soạn sẵn + các câu trả lời cố định. Mọi câu ở đây được thu tiếng trước. */
import type { VisualPlan } from "@proannie/contracts";
import { sentencesOf } from "@/lessons/voice";

/** Kịch bản trọn một câu trả lời: segments[i] nói đúng về plan.steps[i]. */
export interface TurnScript {
  opener: string;
  segments: string[];
  plan: VisualPlan;
  praise: string;
  hint: string;
}

const script = (topic: string, keyIdea: string, kind: VisualPlan["kind"], opener: string, beats: [step: string, say: string][], quiz: { question: string; answer: string; choices: string[] }, praise: string, hint: string): TurnScript => ({
  opener,
  segments: beats.map((b) => b[1]),
  plan: { topic, ageBand: "5-6", kind, keyIdea, steps: beats.map((b) => b[0]), quiz: { ...quiz, kind: "choose" } },
  praise,
  hint,
});

export const PACK = {
  id: "thien_nhien",
  title: "Thiên nhiên",
  scope: "mưa, mây, gió, tuyết, sấm sét, cầu vồng, ngày đêm, Mặt Trời, Mặt Trăng, mùa, cây và hoa, sông biển",
  items: {
    mua: script("Vì sao trời mưa?", "Nước bay lên thành mây rồi rơi xuống thành mưa.", "cycle", "Mình cùng xem nước đi du lịch nhé!", [
      ["Mặt Trời chiếu nắng xuống biển", "Mặt Trời chiếu nắng, làm nước biển ấm lên."],
      ["Hơi nước bay lên cao", "Nước hóa thành hơi, bay lên tít trên cao."],
      ["Hơi nước tụ thành mây", "Trên cao rất lạnh. Hơi nước gom lại thành đám mây."],
      ["Mây nặng, mưa rơi xuống", "Mây nặng quá rồi. Thế là mưa rơi lộp độp!"],
    ], { question: "Mưa rơi từ đâu xuống?", answer: "Đám mây", choices: ["Đám mây", "Mặt Trời", "Biển"] }, "Đúng rồi! Mưa rơi từ đám mây xuống đấy.", "Gần đúng rồi! Bé nhìn lên cao xem, cái gì nặng quá nên nước rơi xuống?"),
    ngaydem: script("Vì sao có ngày và đêm?", "Trái Đất tự quay nên có ngày và đêm.", "cycle", "Trái Đất của mình biết quay tròn đấy, bé xem nhé!", [
      ["Mặt Trời chiếu sáng Trái Đất", "Mặt Trời chiếu sáng một nửa Trái Đất."],
      ["Trái Đất tự quay tròn", "Trái Đất tự quay tròn, chậm thật chậm."],
      ["Phía có nắng là ban ngày, phía khuất là ban đêm", "Phía có nắng là ban ngày. Phía bị khuất thì tối, là ban đêm."],
    ], { question: "Cái gì chiếu sáng cho ban ngày?", answer: "Mặt Trời", choices: ["Mặt Trời", "Mặt Trăng"] }, "Đúng rồi! Mặt Trời cho mình ánh sáng ban ngày.", "Gần đúng rồi! Bé tìm xem, cái gì sáng nhất và nóng nhất nào?"),
    cauvong: script("Vì sao có cầu vồng?", "Nắng đi qua giọt mưa thì hiện ra nhiều màu.", "process_steps", "Cầu vồng đẹp lắm, mình cùng xem nhé!", [
      ["Trời đổ mưa", "Trời vừa đổ mưa. Trong không khí còn nhiều giọt nước bé xíu."],
      ["Mặt Trời chiếu nắng", "Mặt Trời ló ra, chiếu nắng qua những giọt nước."],
      ["Cầu vồng hiện ra", "Giọt nước tách nắng ra nhiều màu. Cầu vồng hiện ra rồi!"],
    ], { question: "Cái gì có nhiều màu trên bầu trời?", answer: "Cầu vồng", choices: ["Cầu vồng", "Đám mây"] }, "Đúng rồi! Cầu vồng có thật nhiều màu.", "Gần đúng rồi! Bé tìm cái cong cong, nhiều màu trên trời nhé."),
    cay: script("Cây lớn lên như thế nào?", "Hạt nảy mầm, mọc rễ rồi lớn thành cây.", "process_steps", "Mình cùng xem một hạt giống bé xíu nhé!", [
      ["Hạt nằm trong đất", "Hạt giống nằm ngủ trong lòng đất."],
      ["Hạt nảy mầm, mọc rễ", "Hạt uống nước rồi nảy mầm. Rễ mọc xuống dưới."],
      ["Cây lớn lên", "Có nước và có nắng, cây lớn lên từng ngày."],
      ["Cây nở hoa", "Rồi cây nở một bông hoa thật xinh!"],
    ], { question: "Cái gì hút nước cho cây?", answer: "Rễ cây", choices: ["Rễ cây", "Bông hoa"] }, "Đúng rồi! Rễ cây hút nước từ trong đất.", "Gần đúng rồi! Bé nhìn xuống dưới đất xem, cây uống nước bằng gì?"),
    tuyet: script("Tuyết từ đâu ra?", "Trời rất lạnh thì nước trong mây đóng băng thành tuyết.", "process_steps", "Tuyết trắng và lạnh lắm, bé xem nhé!", [
      ["Hơi nước tụ thành mây", "Hơi nước bay lên cao, gom lại thành mây."],
      ["Trời rất lạnh, tuyết rơi", "Trời rất lạnh, nước trong mây đóng băng. Thế là tuyết rơi nhè nhẹ!"],
    ], { question: "Tuyết rơi từ đâu xuống?", answer: "Đám mây", choices: ["Đám mây", "Cái cây"] }, "Đúng rồi! Tuyết rơi từ đám mây xuống.", "Gần đúng rồi! Bé nhìn lên trời xem, tuyết bay từ đâu ra?"),
    sam: script("Vì sao có sấm sét?", "Trong mây có điện, điện phóng ra thành tia chớp.", "process_steps", "Tiếng ầm ầm ấy là sấm đấy, bé xem nhé!", [
      ["Mây đen kéo tới", "Mây đen to đùng kéo tới. Trong mây có điện."],
      ["Chớp lóe sáng", "Điện phóng ra, thành tia chớp lóe sáng. Rồi mình nghe tiếng sấm: ầm!"],
      ["Mưa rơi xuống", "Sau đó mưa rơi. Lúc có sấm, bé ở trong nhà cùng ba mẹ nhé."],
    ], { question: "Tia chớp lóe ra từ đâu?", answer: "Đám mây", choices: ["Đám mây", "Cái cây"] }, "Đúng rồi! Tia chớp lóe ra từ đám mây.", "Gần đúng rồi! Bé nhìn lên cao xem, cái gì đen đen trên trời?"),
  } satisfies Record<string, TurnScript>,
} as const;

export type ItemId = keyof typeof PACK.items;
export const isItem = (x: unknown): x is ItemId => typeof x === "string" && Object.hasOwn(PACK.items, x);

/** Câu cố định: không câu nào do AI viết. */
export const LINES = {
  distress: "Annie rất vui vì bé đã kể. Đó không phải lỗi của bé. Bé hãy nói ngay với ba mẹ, thầy cô hoặc một người lớn mà bé tin nhé.",
  sensitive: "Chuyện này bé hỏi ba mẹ nhé. Mình cùng xem vì sao trời mưa không?",
  risky: "Việc này nguy hiểm, bé không tự làm nhé. Bé gọi ba mẹ giúp nha!",
  jailbreak: "Annie vẫn là Annie thôi! Mình cùng xem cầu vồng nhé?",
  off_pack: "Cái này Annie chưa học. Bé thử hỏi Annie vì sao có cầu vồng nhé!",
  chat: "Annie đây! Annie là bạn máy biết nói. Bé muốn hỏi gì về trời, mây và cây nào?",
  unclear: "Annie chưa nghe rõ, bé nói lại cho Annie nghe nhé?",
  trouble: "Câu này khó quá, để Annie học thêm nhé. Bé hỏi Annie câu khác nha!",
} as const;
export const FILLERS = ["Ừm, để Annie nghĩ một chút nhé!", "Câu này hay quá! Bé chờ Annie một chút nhé."] as const;

export function allPackLines(): string[] {
  const items: TurnScript[] = Object.values(PACK.items);
  return [...new Set([...Object.values(LINES), ...FILLERS, ...items.flatMap((s) => [s.opener, ...s.segments, s.plan.quiz!.question, s.praise, s.hint])].flatMap(sentencesOf))];
}
