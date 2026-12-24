// @vitest-environment node
import { describe, expect, it } from "vitest";
import { heardChoice, praisesAnswer } from "@/voice/heard";
import { Story } from "@/voice/story";
import { initialMachine, reduceVoice, type VoiceSignal } from "@/voice/state";
import type { VisualPlan } from "@proannie/contracts";

const plan = {
  topic: "mưa", ageBand: "5-6", kind: "cycle", keyIdea: "Mưa rơi từ mây",
  steps: ["Nắng làm nước bốc hơi", "Hơi nước thành mây", "Mây nặng thì mưa rơi"],
  quiz: { question: "Mưa rơi từ đâu xuống?", kind: "choose", answer: "đám mây", choices: ["Mặt Trời", "đám mây", "biển"] },
} as VisualPlan;

describe("Story: còn thiếu gì trong bài kể", () => {
  it("dừng giữa chừng → nhắc kể từ bước còn thiếu, rồi nhắc câu đố, rồi thôi", () => {
    const s = new Story(plan);
    s.focus(1);
    expect(s.next()).toMatchObject({ step: 2, message: "[Kể tiếp từ bước 2: Hơi nước thành mây]" });
    expect(s.next()!.step).toBe(3);
    expect(s.next()).toEqual({ step: null, message: "[Hỏi lại: Mưa rơi từ đâu xuống?]" });
    expect(s.next()).toBeNull();
  });
  it("câu hỏi cho vui giữa bài không phải câu đố", () => {
    const s = new Story(plan);
    s.focus(1);
    s.hear("Bé có biết hơi nước bay đi đâu không?");
    expect(s.next()!.step).toBe(2);
  });
  it("hỏi câu đố rồi thì tới lượt bé", () => {
    const s = new Story(plan);
    s.focus(3);
    s.hear("Mây nặng thì mưa rơi xuống. Mưa rơi từ đâu xuống nhỉ? ");
    expect(s.next()).toBeNull();
  });
});

describe("đang kể thì không về listening", () => {
  const run = (list: VoiceSignal[]) => {
    let m = initialMachine;
    return list.map((x) => (m = reduceVoice(m, x)).state);
  };
  it("giữ speaking giữa hai đoạn; thả ra khi hết tiếng mới nghe bé", () => {
    expect(run(["start", "connected", "childSpoke", "hold", "turnComplete", "audioStart", "turnComplete", "audioDrained", "audioStart", "turnComplete", "release", "audioDrained"])).toEqual([
      "connecting", "listening", "thinking", "thinking", "thinking", "speaking", "speaking", "speaking", "speaking", "speaking", "speaking", "listening",
    ]);
  });
  it("bé chủ động ngắt thì nghe ngay", () => {
    expect(run(["start", "connected", "hold", "audioStart", "interrupted"]).at(-1)).toBe("listening");
  });
});

describe("nghe bé trả lời bằng lời", () => {
  const c = [{ label: "Mặt Trời" }, { label: "Đám mây" }, { label: "Biển" }];
  it.each([["Đám mây ạ", 1], ["mây", 1], ["Dạ, là mặt trời.", 0], ["biển", 2]])("%s", (said, i) => expect(heardChoice(said, c)).toBe(i));
  it.each(["", "con không biết", "mây hay biển", "Vì sao mây bay?", "không phải mây"])("không chắc: %s", (said) => expect(heardChoice(said, c)).toBe(-1));
  it("số đọc bằng chữ hay chữ số đều nhận", () => {
    const n = [{ label: "4" }, { label: "5" }, { label: "6" }];
    expect(heardChoice("năm ạ", n)).toBe(1);
    expect(heardChoice("bằng 5", n)).toBe(1);
  });
  it("lời khen của Annie", () => {
    expect(praisesAnswer("Đúng rồi! Mưa rơi từ mây.")).toBe(true);
    expect(praisesAnswer("Hoan hô, chính xác!")).toBe(true);
    expect(praisesAnswer("Gần đúng rồi! Bé nhìn lại nhé.")).toBe(false);
  });
});
