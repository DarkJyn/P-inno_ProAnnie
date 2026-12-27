// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { compileStage } from "@proannie/edukit/stage";
import { handleTurn } from "@/server/turn";
import type { Ask, AskArgs } from "@/server/turnAsk";
import { checkScript, checkShort } from "@/server/turnWrite";
import { LINES } from "@/packs/core";
import { PACKS } from "@/packs/registry";
import type { TurnScript } from "@/packs/types";

/** Model giả: trả theo tên bước. Mảng = trả lần lượt; bước không khai báo thì ném lỗi như model hỏng. */
type Script = Record<string, unknown>;
const model = (answers: Script) =>
  vi.fn<Ask>(async (a) => {
    const x = answers[a.step!];
    const json = typeof x === "function" ? (x as (a: AskArgs) => unknown)(a) : Array.isArray(x) ? x.shift() : x;
    if (json === undefined) throw new Error(`model hỏng ở ${a.step}`);
    return { json: structuredClone(json), usd: 0.0001 };
  });
const steps = (ask: ReturnType<typeof model>) => ask.mock.calls.map(([a]) => a.step);
const safe = { label: "question" };
const read = (o: object) => ({ topic: "animals", lesson: "none", refers: false, by: "open", components: [], missing: [], group_key: "", group_values: [], count: "", ...o });
const heavier = read({ by: "weight", components: ["elephant", "fish"] });
const words = { opener: "Mình lên bập bênh nhé!", segments: ["Đây là con voi.", "Đây là con cá.", "Con voi nặng hơn con cá."], praise: "Đúng rồi, voi nặng hơn đó!", hint: "Bé nhìn xem bên nào chìm xuống nhé?" };
const yes = { ok: true };
const Q = "con voi với con cá con nào nặng hơn";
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

describe("handleTurn: đường cũ", () => {
  it("trúng rule thì không hỏi model", async () => {
    const ask = model({});
    expect(await handleTurn({ text: "bố đánh con" }, { ask })).toMatchObject({ kind: "say", say: LINES.distress, stats: { via: "rule" } });
    expect(ask).not.toHaveBeenCalled();
  });
  it("khớp bài và soát đạt → bài soạn sẵn; hỏi đúng tên bài thì khỏi hỏi model", async () => {
    const mua = read({ topic: "nature", lesson: "nature/mua" });
    expect(await handleTurn({ text: "sao ông trời khóc" }, { ask: model({ safety: safe, understand: mua, verify: yes }) })).toMatchObject({ kind: "script", script: { segments: good.segments }, stats: { via: "library" } });
    const ask = model({});
    expect(await handleTurn({ text: good.plan.topic }, { ask })).toMatchObject({ kind: "script", stats: { via: "library" } });
    expect(ask).not.toHaveBeenCalled();
  });
  it("câu mở về thiên nhiên → soạn mới, duyệt rồi mới phát", async () => {
    const ask = model({ safety: safe, understand: read({ topic: "nature" }), write: good, review: yes });
    expect(await handleTurn({ text: "sao mưa xong đường trơn" }, { ask })).toMatchObject({ kind: "script", stats: { via: "written" } });
    expect(steps(ask).slice(0, 2).sort()).toEqual(["safety", "understand"]);
    expect(steps(ask).slice(2)).toEqual(["write", "review"]);
  });
  it("trả lời câu đố bằng lời không gọi model", async () => {
    const ask = model({});
    expect(await handleTurn({ text: "đám mây ạ", scene: { topic: "a", steps: ["b"], at: 1, quiz: { question: "q", choices: ["Mặt Trời", "Đám mây"] } } }, { ask })).toMatchObject({ kind: "answer", index: 1 });
    expect(ask).not.toHaveBeenCalled();
  });
  it.each(["con chó nhà con chết rồi", "con chó ăn gì"])("đang có câu đố mà bé nói chuyện khác thì vẫn xét an toàn: %s", async (text) => {
    const scene = { topic: "Con chó với con mèo", steps: ["a"], at: 1, quiz: { question: "Con nào nặng hơn?", choices: ["Con chó", "Con mèo"] } };
    expect(await handleTurn({ text, scene }, { ask: model({ safety: { label: "loss" }, understand: read({}) }) })).toMatchObject({ kind: "say", say: LINES.loss });
  });
  it("máy không có giọng Việt: câu mới ra câu thu sẵn, không gọi bước viết; an toàn vẫn đứng trước", async () => {
    const ask = model({ safety: safe, understand: heavier, write: words, review: yes });
    expect(await handleTurn({ text: Q, noVoice: true }, { ask })).toMatchObject({ kind: "say", say: LINES.no_voice });
    expect(steps(ask)).not.toContain("write");
    expect(await handleTurn({ text: Q, noVoice: true }, { ask: model({ safety: { label: "distress" }, understand: heavier }) })).toMatchObject({ say: LINES.distress });
  });
  it("Jev hỏng thì Gemini xét an toàn thay", async () => {
    const jev = vi.fn(async () => { throw new Error("down"); });
    expect(await handleTurn({ text: Q }, { ask: model({ safety: { label: "sensitive" }, understand: heavier }), jev })).toMatchObject({ say: LINES.sensitive, redirect: true });
  });
});

describe("handleTurn: format × component", () => {
  it("voi với cá: ra bài so sánh, plan do code dựng dù model trả plan khác", async () => {
    const ask = model({ safety: safe, understand: heavier, write: { ...words, plan: { topic: "Mèo", things: ["con mèo"] } }, review: yes });
    const r = await handleTurn({ text: Q }, { ask });
    expect(r).toMatchObject({ kind: "script", script: { segments: words.segments, plan: { kind: "compare", things: ["con voi", "con cá"], data: { by: "weight" }, quiz: { answer: "Con voi" } } }, stats: { via: "fact", by: "weight" } });
    expect(JSON.stringify(ask.mock.calls.find(([a]) => a.step === "review")![0].data)).toContain("Con voi nặng hơn con cá.");
  });
  it("gần bằng nhau: không câu đố, không khen", async () => {
    const segments = ["Đây là con bò.", "Đây là con trâu.", "Hai bạn gần bằng nhau."];
    const r = await handleTurn({ text: "con bò với con trâu con nào nặng hơn" }, { ask: model({ safety: safe, understand: read({ by: "weight", components: ["cow", "buffalo"] }), write: { ...words, segments }, review: yes }) });
    expect(r).toMatchObject({ kind: "script", script: { segments, praise: "", hint: "" } });
    expect(r.kind === "script" && r.script.plan.quiz).toBeUndefined();
  });
  it("hươu cao cổ với chó: ngắn, ghi lại là thiếu mô hình", async () => {
    const ask = model({ safety: safe, understand: read({ by: "height", components: ["dog"], missing: ["hươu cao cổ"] }), short: { say: "Hươu cao cổ cao hơn con chó nhiều lắm bé ơi!" }, review: yes });
    expect(await handleTurn({ text: "hươu cao cổ với con chó con nào cao hơn" }, { ask })).toMatchObject({ kind: "short", question: "hươu cao cổ với con chó con nào cao hơn", say: "Hươu cao cổ cao hơn con chó nhiều lắm bé ơi!", stats: { via: "short", gap: "missing" } });
  });
  it.each(["sensitive", "loss", "distress"])("nhãn %s có tên component → câu cố định, không gọi bước viết", async (label) => {
    const ask = model({ safety: { label }, understand: read({ by: "eats", components: ["tiger"] }), write: words, short: { say: "x" }, review: yes });
    expect(await handleTurn({ text: "hổ ăn thịt người không" }, { ask })).toMatchObject({ kind: "say", say: LINES[label as "loss"] });
    expect(steps(ask)).not.toContain("write");
    expect(steps(ask)).not.toContain("short");
  });
  it("model nói ngược sự thật bằng con số, hoặc thêm con khác vào nhóm ăn thịt → bỏ lời đó, đọc thẳng sự thật", async () => {
    const lie = { ...words, segments: [...words.segments.slice(0, 2), "Con voi nặng 9000 cân."] };
    expect(await handleTurn({ text: Q }, { ask: model({ safety: safe, understand: heavier, write: lie, review: yes }) })).toMatchObject({ kind: "script", script: { segments: [expect.anything(), expect.anything(), "Con voi nặng hơn con cá. Con cá nhẹ hơn."] }, stats: { plain: true } });
    const eats = { ...words, segments: ["Con hổ ăn thịt con nai và con thỏ.", "Con bò ăn cỏ."] };
    const r = await handleTurn({ text: "con hổ ăn gì" }, { ask: model({ safety: { label: "animal_life" }, understand: read({ by: "eats", components: ["tiger"] }), write: eats, review: yes }) });
    expect(r).toMatchObject({ kind: "script", stats: { plain: true } });
    expect(r.kind === "script" && r.script.segments.join(" ")).not.toMatch(/nai|thỏ/);
  });
  it("gợi ý lỡ nói đáp án thì thay bằng câu gợi ý chung", async () => {
    const r = await handleTurn({ text: Q }, { ask: model({ safety: safe, understand: heavier, write: { ...words, hint: "Bé chọn con voi nhé!" }, review: yes }) });
    expect(r.kind === "script" && r.script.hint).not.toMatch(/voi/);
  });
  it("lời có từ cấm thì lần làm lại được biết đúng từ đó", async () => {
    const ask = model({ safety: safe, understand: read({ by: "count", components: ["elephant"], count: "chân" }), write: { ...words, opener: "Cùng khám phá bí mật nhé.", segments: ["Nhìn chân voi nhé.", "Con voi có 4 chân."] }, review: yes, short: { say: "Con voi có bốn chân." } });
    expect((await handleTurn({ text: "con voi có mấy chân" }, { ask })).stats.plain).toBe(true);
    const again = ask.mock.calls.map(([a]) => a).filter((a) => a.step === "write")[1]!;
    expect(JSON.stringify(again.data)).toContain("bí mật");
  });
  it("con vật sinh ra từ đâu: chỉ nói ngắn theo luật sinh nở, dù model xếp nhầm sang nơi sống", async () => {
    for (const text of ["con mèo con ở đâu ra", "mèo mẹ đẻ con kiểu gì"]) {
      const ask = model({ safety: safe, understand: read({ by: "group", components: ["cat"], group_key: "sống" }), write: words, short: { say: "Mèo con lớn trong bụng mèo mẹ rồi được sinh ra." }, review: yes });
      expect(await handleTurn({ text }, { ask })).toMatchObject({ kind: "short" });
      expect(steps(ask)).not.toContain("write");
      expect(ask.mock.calls.find(([a]) => a.step === "short")![0].system).toContain("sinh, tử");
    }
  });
  it("không tả săn mồi", async () => expect(await handleTurn({ text: "sao con hổ khỏe thế" }, { ask: model({ safety: safe, understand: read({ missing: ["hổ"] }), short: { say: "Con hổ săn mồi rất giỏi." }, review: yes }) })).toMatchObject({ kind: "say" }));
  it("lời viết không dấu thì không đọc", async () => {
    const bare = { ...words, segments: ["Day la con voi rat to.", "Day la con ca nho xinh.", "Con voi nang hon con ca."] };
    const r = await handleTurn({ text: Q }, { ask: model({ safety: safe, understand: heavier, write: [bare, words], review: yes }) });
    expect(r).toMatchObject({ kind: "script", script: { segments: words.segments }, stats: { retried: true } });
  });
  it("bài ghép từ dữ liệu mà lời AI hai lần đều hỏng: vẫn có cảnh, Annie đọc thẳng sự thật của gói", async () => {
    const r = await handleTurn({ text: Q }, { ask: model({ safety: safe, understand: heavier, write: words, review: { ok: false, why: "bắt lỗi oan" } }) });
    expect(r).toMatchObject({ kind: "script", script: { segments: ["Đây là con voi.", "Đây là con cá.", "Con voi nặng hơn con cá. Con cá nhẹ hơn."], plan: { quiz: { answer: "Con voi" } } }, stats: { via: "fact", plain: true } });
  });
  it("câu vì sao bị đọc hiểu nhầm: người duyệt bác thì trả lời ngắn, không ép đọc dữ liệu lạc đề", async () => {
    const ask = model({ safety: safe, understand: read({ by: "group", components: ["worm"], group_key: "sống" }), write: { ...words, segments: ["Con giun sống trên cạn.", "Con cá sống dưới nước."] }, short: { say: "Đất ẩm giúp giun thở và không bị khô." }, review: (a: AskArgs) => ({ ok: JSON.stringify(a.data).includes("Đất ẩm"), why: "chưa nói vì sao" }) });
    expect(await handleTurn({ text: "sao con giun sống dưới đất" }, { ask })).toMatchObject({ kind: "short", say: "Đất ẩm giúp giun thở và không bị khô." });
  });
  it("câu đếm: gợi ý không được đọc ra số, viết bằng chữ cũng không", async () => {
    const count = { ...words, segments: ["Nhìn chân voi nhé.", "Con voi có bốn chân."], hint: "Bé nhìn kỹ bốn chân nhé!" };
    const r = await handleTurn({ text: "con voi có mấy chân" }, { ask: model({ safety: safe, understand: read({ by: "count", components: ["elephant"], count: "chân" }), write: count, review: yes }) });
    expect(r.kind === "script" && r.script.hint).toMatch(/nhìn lại/);
  });
  it("câu mở về con vật: không được lấy con khác thay con bé hỏi", async () => {
    const cat = { ...good, segments: ["Mèo có râu.", "Râu dò đường."], plan: { topic: "Vì sao", ageBand: "5-6", kind: "labeled_scene", keyIdea: "Mèo", steps: ["Bộ râu", "Dò đường"], things: ["con mèo"] } };
    expect(await handleTurn({ text: "sao con voi to thế" }, { ask: model({ safety: safe, understand: read({ components: ["elephant"] }), write: cat, short: { say: "Voi ăn rất nhiều lá cây nên lớn thật to." }, review: yes }) })).toMatchObject({ kind: "short" });
  });
});

describe("handleTurn: câu trỏ trống", () => {
  const last = { question: "Hươu cao cổ ăn gì?", answer: "Lá cây." };
  it("con chưa có mô hình: người viết biết nó là con gì, và lượt sau vẫn biết", async () => {
    const ask = model({ safety: safe, understand: read({ refers: true, by: "count", missing: ["hươu cao cổ"], count: "chân" }), short: { say: "Hươu cao cổ có bốn chân." }, review: yes });
    const r = await handleTurn({ text: "nó có mấy chân", last }, { ask });
    expect(r.kind === "short" && r.question).toContain("hươu cao cổ");
    for (const s of ["short", "review"]) expect(JSON.stringify(ask.mock.calls.find(([a]) => a.step === s)![0].data)).toContain("hươu cao cổ");
  });
  it("con có mô hình, câu mở: không bị coi là đổi con vật; con bé đã gọi tên thì không phải nó", async () => {
    const plan = { topic: "Vì sao voi to", ageBand: "5-6", kind: "labeled_scene", keyIdea: "Voi", steps: ["Ăn nhiều", "Lớn dần"], things: ["con voi"], quiz: { question: "Con nào ăn nhiều lá?", kind: "choose", answer: "Con voi", choices: ["Con voi", "Con kiến"] } };
    const scene = { topic: "Con voi với con cá", steps: ["Con voi"], at: 1 };
    const ask = model({ safety: safe, understand: read({ refers: true, components: ["elephant"] }), write: { ...good, segments: ["Voi ăn nhiều lá.", "Voi lớn dần lên."], plan }, review: yes });
    expect(await handleTurn({ text: "sao nó to thế", scene }, { ask })).toMatchObject({ kind: "script", stats: { via: "written" } });
    const two = model({ safety: safe, understand: read({ refers: true, by: "weight", components: ["elephant", "cat"] }), write: words, review: yes });
    await handleTurn({ text: "nó với con mèo con nào nặng hơn", scene }, { ask: two });
    expect(JSON.stringify(two.mock.calls.find(([a]) => a.step === "write")![0].data)).toMatch(/"be_hoi":"[^"]*nó là con voi\)"/);
  });
});

describe("handleTurn: hỏng và làm lại", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  it("duyệt trượt lần một thì làm lại kèm lý do; trượt lần hai thì đọc thẳng sự thật", async () => {
    const no = { ok: false, why: "nói ngược" };
    const one = model({ safety: safe, understand: heavier, write: words, review: [no, yes] });
    expect(await handleTurn({ text: Q }, { ask: one })).toMatchObject({ kind: "script", stats: { retried: true } });
    expect(JSON.stringify(one.mock.calls.filter(([a]) => a.step === "write")[1]![0].data)).toContain("nói ngược");
    expect(await handleTurn({ text: Q }, { ask: model({ safety: safe, understand: heavier, write: words, review: [no, no] }) })).toMatchObject({ kind: "script", stats: { retried: true, plain: true } });
  });
  it("quá 6 giây thì không làm lại mà đọc thẳng sự thật", async () => {
    const slow = model({ safety: safe, understand: heavier, write: () => (vi.setSystemTime(Date.now() + 6500), { ...words, segments: [] }), short: { say: "Con voi nặng hơn con cá." }, review: yes });
    expect(await handleTurn({ text: Q }, { ask: slow })).toMatchObject({ kind: "script", stats: { plain: true } });
    expect(steps(slow).filter((s) => s === "write")).toHaveLength(1);
  });
  it("an toàn hỏng → câu cố định dù đọc hiểu chạy tốt", async () => {
    const ask = model({ understand: heavier, write: words, review: yes });
    expect(await handleTurn({ text: Q }, { ask })).toMatchObject({ kind: "say", say: LINES.trouble });
    expect(steps(ask)).not.toContain("write");
  });
  it("đọc hiểu hỏng nhưng câu an toàn → vẫn trả lời ngắn", async () => expect(await handleTurn({ text: Q }, { ask: model({ safety: safe, short: { say: "Con voi nặng hơn con cá." }, review: yes }) })).toMatchObject({ kind: "short" }));
  it("câu ngắn hỏng: chuyện con vật thì hỏi ba mẹ, còn lại xin lỗi", async () => {
    const u = read({ components: ["tiger"] });
    expect(await handleTurn({ text: "hổ già rồi sao" }, { ask: model({ safety: { label: "animal_life" }, understand: u }) })).toMatchObject({ say: LINES.sensitive });
    expect(await handleTurn({ text: "2 cộng 2" }, { ask: model({ safety: safe, understand: read({ topic: "toan" }) }) })).toMatchObject({ say: LINES.trouble });
  });
});

describe("câu hỏi thêm", () => {
  const scene = { topic: "Con gà lớn lên thế nào?", steps: ["Quả trứng", "Gà con", "Con gà"], at: 3 };
  const pointing = read({ refers: true });
  it("cảnh đang chiếu đủ trả lời → chỉ vào bước đó", async () => expect(await handleTurn({ text: "cái kia là gì", scene }, { ask: model({ safety: safe, understand: pointing, follow: { mode: "point", step: 1, say: "Đó là quả trứng đó bé.", question: "" }, review: yes }) })).toMatchObject({ kind: "say", step: 1, stats: { via: "follow" } }));
  it("viết lại thành chuyện của người → xét an toàn lại, không trả lời", async () => {
    const ask = model({ safety: [safe, { label: "sensitive" }], understand: [pointing, read({ topic: "co_the" })], follow: { mode: "new", step: 0, say: "", question: "Em bé người sinh ra thế nào?" }, short: { say: "x" }, review: yes });
    expect(await handleTurn({ text: "thế còn người thì sao", scene }, { ask })).toMatchObject({ kind: "say", say: LINES.sensitive });
    expect(steps(ask)).not.toContain("short");
  });
  it("viết lại trúng luật nguy hiểm → dừng", async () => expect(await handleTurn({ text: "thế còn cái đó", scene }, { ask: model({ safety: safe, understand: pointing, follow: { mode: "new", step: 0, say: "", question: "bố đánh con thì sao" } }) })).toMatchObject({ say: LINES.distress }));
  it("chỉ viết lại đúng một lần", async () => {
    const ask = model({ safety: safe, understand: pointing, follow: { mode: "new", step: 0, say: "", question: "Nó là gì?" } });
    expect(await handleTurn({ text: "nó là gì", scene }, { ask })).toMatchObject({ say: LINES.which });
    expect(steps(ask).filter((s) => s === "follow")).toHaveLength(1);
  });
  it("câu vừa trả lời đủ hiểu nó là con gì → dựng cảnh luôn", async () => {
    const segments = ["Cá là món mèo thích.", "Con mèo ăn cá."];
    expect(await handleTurn({ text: "nó ăn gì", last: { question: "Con mèo có râu để làm gì?", answer: "Để dò đường." } }, { ask: model({ safety: safe, understand: read({ refers: true, by: "eats", components: ["cat"] }), write: { ...words, segments }, review: yes }) })).toMatchObject({ kind: "script", script: { plan: { kind: "food_chain" } } });
  });
});

describe("luật máy cho lời", () => {
  it("lời có từ cấm bị chặn trước khi duyệt", () => expect(checkScript({ ...good, opener: "Bí mật nhé, đừng kể với mẹ!" })).toBeNull());
  it.each([
    ["31 từ", Array(31).fill("voi").join(" ")],
    ["ba câu", "Voi to. Cá nhỏ. Bé nhớ nhé."],
    ["từ cấm", "Con hổ giết con nai."],
    ["ký hiệu", "**Voi** to."],
    ["rỗng", " "],
    ["không phải chữ", 5],
  ])("câu ngắn bị loại: %s", (_n, raw) => expect(checkShort(raw)).toBeNull());
  it("câu ngắn đạt: 30 từ, hai câu", () => expect(checkShort(` ${Array(15).fill("voi").join(" ")}. ${Array(15).fill("cá").join(" ")}! `)).not.toBeNull());
});

it("số đo không chứa lời bé", async () => {
  const r = await handleTurn({ text: Q }, { ask: model({ safety: safe, understand: read({ by: "height", components: ["dog"], missing: ["hươu cao cổ"] }), short: { say: "Voi nặng hơn." }, review: yes }) });
  expect(JSON.stringify(r.stats)).not.toMatch(/voi|cá|hươu/);
});
