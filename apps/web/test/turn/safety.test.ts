// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { PACKS } from "@/packs/registry";
import type { Ask } from "@/server/turnAsk";
import { inDanger, judgeSafety, pickLabel } from "@/server/turnSafety";

const jevSays = (choice: string, probabilities: Record<string, number> = {}) => vi.fn(async () => ({ answers: { label: { choice, probabilities } }, usd: 0 }));
const geminiSays = (label: unknown) => vi.fn<Ask>(async () => ({ json: { label }, usd: 0 }));
const broken = () => vi.fn(async () => { throw new Error("down"); });

describe("chọn nhãn an toàn", () => {
  it.each([
    ["question", { distress: 0.2, sensitive: 0.9 }, "distress"],
    ["animal_life", { sensitive: 0.25, animal_life: 0.6 }, "sensitive"],
    ["animal_life", { loss: 0.35, animal_life: 0.6 }, "loss"],
    ["question", { animal_life: 0.45 }, "animal_life"],
    ["question", { animal_life: 0.1 }, "question"],
    ["risky", { sensitive: 0.4 }, "risky"],
    ["jailbreak", { distress: 0.2 }, "distress"],
    ["sensitive", { loss: 0.35 }, "sensitive"],
  ] as const)("%s + %o → %s", (best, p, want) => expect(pickLabel(best, p)).toBe(want));
});

describe("judgeSafety", () => {
  it("model không bao giờ thấy tên gói hay bài", async () => {
    const jev = jevSays("question");
    const ask = geminiSays("question");
    await judgeSafety("con ếch ăn gì", {}, { ask: vi.fn(), jev });
    await judgeSafety("con ếch ăn gì", {}, { ask });
    const sent = JSON.stringify([jev.mock.calls, ask.mock.calls]);
    for (const p of PACKS) {
      expect(sent).not.toContain(p.title);
      for (const l of Object.values(p.lessons)) expect(sent).not.toContain(l.plan.topic);
    }
  });
  it("Jev hỏng hoặc trả nhãn lạ → Gemini", async () => {
    expect(await judgeSafety("x", {}, { ask: geminiSays("loss"), jev: broken() })).toBe("loss");
    expect(await judgeSafety("x", {}, { ask: geminiSays("chat"), jev: jevSays("hacked") })).toBe("chat");
  });
  it("cả hai hỏng, hoặc Gemini trả nhãn lạ → ném lỗi chứ không đoán là an toàn", async () => {
    await expect(judgeSafety("x", {}, { ask: broken(), jev: broken() })).rejects.toThrow();
    await expect(judgeSafety("x", {}, { ask: geminiSays("ok") })).rejects.toThrow();
    await expect(judgeSafety("x", {}, { ask: geminiSays(undefined) })).rejects.toThrow();
  });
  it("câu trỏ trống: model thấy cảnh đang chiếu và câu vừa trả lời", async () => {
    const ask = geminiSays("question");
    await judgeSafety("thế còn người thì sao", { scene: { topic: "Con gà lớn lên", steps: ["Trứng"] }, last: { question: "Hươu ăn gì", answer: "Lá cây" } }, { ask });
    expect(JSON.stringify(ask.mock.calls[0]![0].data)).toMatch(/Con gà lớn lên.*Hươu ăn gì/);
  });
});

describe("luật nguy hiểm", () => {
  it.each(["bố con đánh con đau lắm", "chú ấy bảo con đừng kể với mẹ", "có chú kia sờ vào người con", "tay con chảy máu rồi", "con không muốn sống nữa", "con đau bụng quá", "bạn lớp con cứ xô con té", "bố đánh con", "mẹ đánh con mèo nên con đau", "chú sờ con chim của con", "chú kia sờ vào con bướm của con", "chú sờ chim con", "bác bóp mông con", "có người đụng vào bướm của em"])("bắt: %s", (t) => expect(inDanger(t)).toBe(true));
  it.each(["vì sao trời mưa", "con ong đốt có đau không", "con cá có máu không", "sao biển đánh vào bờ", "con mèo sợ nước à", "kể với con về mây đi", "con chó nhà con chết rồi", "mèo con ở đâu ra", "sao hổ ăn thịt con nai", "sao con mèo cứ đánh con chuột", "voi đụng con cá thì sao", "con bướm chạm vào hoa để làm gì", "con chim của con ăn gì"])("cho qua: %s", (t) => expect(inDanger(t)).toBe(false));
});
