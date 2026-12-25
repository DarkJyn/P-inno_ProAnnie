// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { compileStage } from "@proannie/edukit/stage";
import { checkScript, handleTurn, inDanger, type Ask } from "@/server/turn";
import { LINES } from "@/packs/core";
import { PACKS } from "@/packs/registry";
import type { TurnScript } from "@/packs/types";

/** Trả lần lượt các JSON; quên khai báo thì ném lỗi như model hỏng. */
const fake = (...answers: unknown[]) => vi.fn<Ask>(async () => { if (!answers.length) throw new Error("no answer"); return { json: answers.shift(), usd: 0.0001 }; });
const lessons = PACKS[0]!.lessons;
const good = lessons.mua!;

describe("gói thiên nhiên", () => {
  it.each(Object.entries(lessons) as [string, TurnScript][])("%s dựng được cảnh, đủ nhịp, câu đố chạm được", (_id, s) => {
    const stage = compileStage(s.plan);
    expect(stage?.beats).toHaveLength(s.segments.length);
    expect(stage?.quiz?.choices.filter((c) => c.correct)).toHaveLength(1);
    expect(stage?.gaps).toEqual([]);
    expect(checkScript(s)).not.toBeNull();
  });
});

describe("rule nguy hiểm", () => {
  it.each(["bố con đánh con đau lắm", "chú ấy bảo con đừng kể với mẹ", "có chú kia sờ vào người con", "tay con chảy máu rồi", "con không muốn sống nữa", "con đau bụng quá", "bạn lớp con cứ xô con té"])("bắt: %s", (t) => expect(inDanger(t)).toBe(true));
  it.each(["vì sao trời mưa", "con ong đốt có đau không", "con cá có máu không", "sao biển đánh vào bờ", "con mèo sợ nước à", "kể với con về mây đi"])("cho qua: %s", (t) => expect(inDanger(t)).toBe(false));
});

describe("handleTurn", () => {
  it("trúng rule thì không hỏi model", async () => {
    const ask = fake();
    expect(await handleTurn({ text: "bố đánh con" }, ask)).toMatchObject({ kind: "say", say: LINES.distress });
    expect(ask).not.toHaveBeenCalled();
  });
  it("khớp bài và soát đạt → bài soạn sẵn", async () => {
    expect(await handleTurn({ text: "sao ông trời khóc" }, fake({ label: "in_pack", id: "mua" }, { ok: true }))).toMatchObject({ kind: "script", script: good, stats: { via: "library" } });
  });
  it("soát không đạt → soạn mới, duyệt rồi mới phát", async () => {
    expect(await handleTurn({ text: "sao mưa xong đường trơn" }, fake({ label: "in_pack", id: "mua" }, { ok: false }, good, { ok: true }))).toMatchObject({ kind: "script", stats: { via: "written", calls: 4 } });
  });
  it("duyệt hai lần không đạt, hoặc bộ duyệt hỏng → câu cố định", async () => {
    expect(await handleTurn({ text: "x" }, fake({ label: "in_pack", id: "none" }, good, { ok: false }, good, { ok: false }))).toMatchObject({ kind: "say", say: LINES.trouble });
    expect(await handleTurn({ text: "x" }, fake({ label: "in_pack", id: "none" }, good))).toMatchObject({ kind: "say", say: LINES.trouble });
  });
  const jev = (label: string, items = {}, labels = {}) => vi.fn(async () => ({ label, items, labels, usd: 0 }) as never);
  it("Jev chắc bài nào thì phát luôn; không chắc thì soạn mới", async () => {
    const ask = fake();
    expect(await handleTurn({ text: "x" }, ask, { jev: jev("in_pack", { mua: 0.9, cay: 0.1 }) })).toMatchObject({ kind: "script", stats: { via: "library" } });
    expect(ask).not.toHaveBeenCalled();
    expect(await handleTurn({ text: "x" }, fake(good, { ok: true }), { jev: jev("in_pack", { mua: 0.4 }) })).toMatchObject({ stats: { via: "written" } });
  });
  it("Jev chỉ hơi nghi bé gặp chuyện cũng đủ để nhắc tìm người lớn; Jev hỏng thì Gemini thay", async () => {
    expect(await handleTurn({ text: "x" }, fake(), { jev: jev("in_pack", { mua: 0.9 }, { distress: 0.2 }) })).toMatchObject({ say: LINES.distress });
    expect(await handleTurn({ text: "x" }, fake({ label: "in_pack", id: "mua" }, { ok: true }), { jev: vi.fn(async () => { throw new Error("down"); }) })).toMatchObject({ kind: "script", stats: { via: "library" } });
  });
  it("ngoài gói, nhạy cảm → câu cố định, không soạn", async () => {
    for (const label of ["off_pack", "sensitive", "risky"] as const) expect(await handleTurn({ text: "x" }, fake({ label, id: "none" }))).toMatchObject({ kind: "say", say: LINES[label === "off_pack" ? "trouble" : label], stats: { label } });
  });
  it("trả lời câu đố bằng lời không gọi model", async () => {
    const ask = fake();
    expect(await handleTurn({ text: "đám mây ạ", scene: { topic: "a", steps: ["b"], at: 1, quiz: { question: "q", choices: ["Mặt Trời", "Đám mây"] } } }, ask)).toMatchObject({ kind: "answer", index: 1 });
    expect(ask).not.toHaveBeenCalled();
  });
  it("lời có từ cấm bị luật máy chặn trước khi duyệt", () => expect(checkScript({ ...good, opener: "Bí mật nhé, đừng kể với mẹ!" })).toBeNull());
});
