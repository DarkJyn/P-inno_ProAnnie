// @vitest-environment node
import { describe, expect, it } from "vitest";
import { heardChoice, praisesAnswer } from "@/voice/heard";
import { SilenceTrim, SpokenText } from "@/voice/spokenText";
import { Story } from "@/voice/story";
import { rollingCaption } from "@/session/useTalk";
import { initialMachine, reduceVoice, type VoiceSignal } from "@/voice/state";
import type { VisualPlan } from "@proannie/contracts";

const plan = {
  topic: "mưa", ageBand: "5-6", kind: "cycle", keyIdea: "Mưa rơi từ mây",
  steps: ["Nắng làm nước bốc hơi", "Hơi nước thành mây", "Mây nặng thì mưa rơi"],
  quiz: { question: "Mưa rơi từ đâu xuống?", kind: "choose", answer: "đám mây", choices: ["Mặt Trời", "đám mây", "biển"] },
} as VisualPlan;

describe("Story: ứng dụng cầm nhịp", () => {
  const all = (s: Story) => {
    const out: (number | null)[] = [];
    for (let c = s.next(); c; c = s.next()) out.push(c.step);
    return out;
  };
  it("mời từng bước, nói câu đệm, rồi đố, rồi thôi", () => {
    const s = new Story(plan);
    expect(s.next()).toEqual({ step: 1, message: "[Kể bước 1: Nắng làm nước bốc hơi]", restMs: 0 });
    expect(s.next()!.step).toBe(2);
    expect(s.next()!.step).toBe(3);
    const bridge = s.next()!;
    expect(bridge.message).toMatch(/^\[Báo đố: .*đố.*!\]$/);
    expect(bridge.step).toBeNull();
    expect(bridge.restMs).toBeGreaterThan(500);
    const quiz = s.next()!;
    expect(quiz).toMatchObject({ step: null, message: "[Hỏi lại: Mưa rơi từ đâu xuống?]" });
    expect(quiz.restMs).toBeGreaterThan(0);
    expect(s.next()).toBeNull();
  });
  it("Annie lỡ kể sang bước sau → hình theo, không mời lại bước đó", () => {
    const s = new Story(plan);
    s.next();
    expect(s.follow("Nắng làm nước bốc hơi lên trời.")).toBeNull();
    expect(s.follow("Nắng làm nước bốc hơi lên trời. Rồi hơi nước tụ thành mây.")).toBe(2);
    expect(all(s)).toEqual([3, null, null]);
  });
  it("Annie tự đố luôn → không đố lần hai; hỏi cho vui thì vẫn kể tiếp", () => {
    const s = new Story(plan);
    s.follow("Bé có biết hơi nước bay đi đâu không?");
    expect([s.next()!.step, s.next()!.step, s.next()!.step]).toEqual([1, 2, 3]);
    s.follow("Mây nặng thì mưa rơi. Mưa rơi từ đâu xuống nhỉ?");
    expect(s.next()).toBeNull();
  });
});

describe("SpokenText: phụ đề không chạy trước giọng", () => {
  it("chữ tới đủ nhưng loa mới đọc một nửa → chỉ hiện chừng một nửa, tròn từ", () => {
    const t = new SpokenText();
    t.addText("Hạt giống nảy mầm rồi mọc thành cây con.");
    t.addAudio(3);
    t.finish();
    expect(t.heard(3)).toBe("");
    const half = t.heard(1.5);
    expect(t.text.startsWith(half + " ")).toBe(true);
    expect(half.length).toBeGreaterThan(12);
    expect(half.length).toBeLessThan(28);
    expect(t.heard(2)).toBe(half); // không lùi
    expect(t.heard(0)).toBe(t.text);
  });
  it("chưa có tiếng thì hiện luôn (lượt chỉ có chữ)", () => {
    const t = new SpokenText();
    t.addText("Chào bé!");
    expect(t.heard(0)).toBe("Chào bé!");
  });
  it("câu dài sang dòng mới, luôn thấy từ đang đọc", () => {
    const long = "Cái gì hút nước và chất dinh dưỡng ở dưới đất để nuôi cái cây lớn lên hả bé?";
    expect(rollingCaption(long.slice(0, 40))).toBe(long.slice(0, 40).trim());
    expect(rollingCaption(long).endsWith("hả bé?")).toBe(true);
    expect(rollingCaption(long).length).toBeLessThanOrEqual(60);
  });
});

describe("SilenceTrim", () => {
  it("mười giây im lặng còn nửa giây, tiếng nói giữ nguyên", () => {
    const t = new SilenceTrim(24000);
    const voice = new Float32Array(2400).fill(0.3);
    expect(t.push(voice)).toHaveLength(2400);
    let n = 0;
    for (let i = 0; i < 10; i++) n += t.push(new Float32Array(24000)).length;
    expect(n).toBe(12000);
    expect(t.push(voice)).toHaveLength(2400);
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
  const animals = [{ label: "Con chó" }, { label: "Con mèo" }, { label: "Con hổ" }];
  it.each(["con chó nhà con chết rồi", "con chó cắn con", "con chó ăn gì", "con chó có mấy chân", "hổ ăn thịt người không", "con mèo sợ con quá", "con mèo nặng hơn không"])("nhắc tên một đáp án mà nói chuyện khác thì không phải trả lời đố: %s", (said) => expect(heardChoice(said, animals, "Con nào nặng hơn?")).toBe(-1));
  it.each([["con chọn con mèo", 1], ["con mèo nặng hơn ạ", 1], ["con nghĩ là con chó", 0], ["hổ", 2]])("trả lời đố bằng cả câu: %s", (said, i) => {
    expect(heardChoice(said, animals, "Con nào nặng hơn?")).toBe(i);
  });
  it("lời khen của Annie", () => {
    expect(praisesAnswer("Đúng rồi! Mưa rơi từ mây.")).toBe(true);
    expect(praisesAnswer("Hoan hô, chính xác!")).toBe(true);
    expect(praisesAnswer("Gần đúng rồi! Bé nhìn lại nhé.")).toBe(false);
  });
});
