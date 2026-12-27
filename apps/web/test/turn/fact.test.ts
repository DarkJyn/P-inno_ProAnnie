// @vitest-environment node
/** Dữ liệu gói + điều bé hỏi → kế hoạch vẽ. Không model: con nào hơn, đáp án nào đúng đều do code quyết. */
import { describe, expect, it } from "vitest";
import { compileStage, propOf } from "@proannie/edukit/stage";
import { PACKS, componentsOf } from "@/packs/registry";
import { cappedPlanSchema } from "@/server/plan";
import { realSize } from "@/world/desk/stages/sizes";
import { CLOSE, buildFact, type Fact, type PackAsk } from "@/server/turnFact";

const ask = (o: Partial<PackAsk>): PackAsk => ({ by: "open", components: [], missing: [], ...o });
const all = componentsOf(PACKS);
type Built = Extract<Fact, { plan: unknown }>;
function built(o: Partial<PackAsk>): Built {
  const f = buildFact(ask(o), PACKS);
  if ("gap" in f) throw new Error(`không dựng được: ${f.gap} ${JSON.stringify(o)}`);
  return f;
}
/** Kế hoạch dùng được thật: qua giới hạn độ dài, ra cảnh, mỗi nhịp một sự thật, đúng một đáp án. */
function stageOf(f: Built) {
  expect(cappedPlanSchema.safeParse(f.plan).success, f.plan.topic).toBe(true);
  const s = compileStage(f.plan);
  expect(s, f.plan.topic).not.toBeNull();
  expect(s!.beats, f.plan.topic).toHaveLength(f.facts.length);
  expect(f.plan.steps).toHaveLength(f.facts.length);
  if (s!.quiz && s!.quiz.mode !== "voice") expect(s!.quiz.choices.filter((c) => c.correct), f.plan.topic).toHaveLength(1);
  return s!;
}
const props = (s: ReturnType<typeof stageOf>) =>
  s.stage === "lineup" ? s.items.map((i) => i.prop) : s.stage === "groups" ? s.groups.flatMap((g) => g.items ?? [g.prop]) : s.stage === "trail" ? s.nodes.map((n) => n.prop) : s.stage === "hero" && s.hero.type === "thing" ? [s.hero.prop, ...s.hero.parts] : [];

describe("câu mốc", () => {
  it("voi nặng hơn cá", () => {
    const f = built({ by: "weight", components: ["elephant", "fish"] });
    expect(f.plan).toMatchObject({ kind: "compare", things: ["con voi", "con cá"], data: { by: "weight", amounts: [4000, 1] }, quiz: { question: "Con voi với con cá, con nào nặng hơn?", answer: "Con voi" } });
    expect(f.facts[2]).toBe("Con voi nặng hơn con cá. Con cá nhẹ hơn.");
    expect(props(stageOf(f))).toEqual(["elephant", "fish"]);
  });
  it("hỏi ngược thứ tự vẫn ra voi", () => expect(built({ by: "weight", components: ["fish", "elephant"] }).plan).toMatchObject({ things: ["con cá", "con voi"], quiz: { answer: "Con voi" } }));
  it("thỏ nhanh hơn rùa, máy bay nhanh hơn ô tô", () => {
    expect(built({ by: "speed", components: ["rabbit", "turtle"] }).plan.quiz?.answer).toBe("Con thỏ");
    expect(built({ by: "speed", components: ["car", "plane"] }).plan.quiz).toMatchObject({ question: "Ô tô với máy bay, cái nào nhanh hơn?", answer: "Máy bay" });
  });
  it("con nào to hơn: đứng cạnh nhau theo cỡ thật, không lên cân", () => {
    const f = built({ by: "size", components: ["elephant", "whale"] });
    expect(f.plan.quiz).toMatchObject({ question: "Con voi với cá voi, con nào to hơn?", answer: "Cá voi" });
    expect(f.plan.data).toBeUndefined();
    expect(props(stageOf(f))).toEqual(["elephant", "whale"]);
  });
  it("to hơn: hình phải khớp lời, không khớp thì không tuyên bố con nào thắng", () => {
    for (const a of Object.keys(all)) for (const b of Object.keys(all)) {
      const f = a === b ? null : buildFact(ask({ by: "size", components: [a, b] }), PACKS);
      if (!f || "gap" in f || !f.plan.quiz) continue;
      const [win, lose] = f.plan.quiz.answer.toLowerCase() === all[a]!.names[0]!.toLowerCase() ? [a, b] : [b, a];
      expect(realSize(all[win]!.prop), `${win} > ${lose}`).toBeGreaterThan(realSize(all[lose]!.prop) * CLOSE);
    }
    expect(built({ by: "size", components: ["chicken", "duck"] }).plan.quiz).toBeUndefined();
    expect(buildFact(ask({ by: "size", components: ["snake", "pig"] }), PACKS)).toEqual({ gap: "missing" });
  });
  it("rùa không nặng hơn mèo; con vật chạy hết sức không đem so sát nút với xe chạy thường", () => {
    expect(built({ by: "weight", components: ["turtle", "cat"] }).plan.quiz?.answer).toBe("Con mèo");
    for (const [a, b] of [["rabbit", "motorbike"], ["horse", "motorbike"], ["eagle", "car"], ["tiger", "bus"]] as const) expect(buildFact(ask({ by: "speed", components: [a, b] }), PACKS), a).toEqual({ gap: "missing" });
    expect(built({ by: "speed", components: ["horse", "bike"] }).plan.quiz?.answer).toBe("Con ngựa");
    expect(built({ by: "speed", components: ["cow", "train"] }).plan.quiz?.answer).toBe("Tàu hỏa");
    expect(built({ by: "size", components: ["cow", "tiger"] }).plan.quiz?.answer).toBe("Con bò");
    expect(built({ by: "speed", components: ["snail", "car"] }).plan.quiz?.answer).toBe("Ô tô");
  });
  it("vòng đời nhiều bước: câu đố hỏi bước cuối, không lẫn với bước ngay sau", () => expect(built({ by: "stages", components: ["butterfly"] }).plan.quiz?.question).toBe("Cuối cùng quả trứng lớn lên thành gì?"));
  it("bò với trâu: gần bằng nhau, không đố, không diễn hơn kém", () => {
    const f = built({ by: "weight", components: ["cow", "buffalo"] });
    expect(f.plan.quiz).toBeUndefined();
    expect(f.plan.data).toBeUndefined();
    expect(f.facts[2]).toContain("gần bằng nhau");
    expect(props(stageOf(f))).toEqual(["cow", "buffalo"]);
  });
  it("hươu cao cổ với chó: thiếu một con thì không dựng nửa cảnh", () => expect(buildFact(ask({ by: "height", components: ["dog"], missing: ["hươu cao cổ"] }), PACKS)).toEqual({ gap: "missing" }));
  it("mèo ăn cá", () => {
    const f = built({ by: "eats", components: ["cat"] });
    expect(f.plan).toMatchObject({ kind: "food_chain", quiz: { question: "Con mèo thích ăn gì?", answer: "Cá" } });
    expect(props(stageOf(f))).toEqual(["fish", "cat"]);
  });
  it("hổ ăn gì: xếp nhóm ăn thịt, ăn cỏ; không lời nào ghép con hổ với con vật khác bị ăn", () => {
    const f = built({ by: "eats", components: ["tiger"] });
    const s = stageOf(f);
    expect(f.plan.kind).toBe("sorting");
    expect(s.stage === "groups" && s.groups[0]!.items![0]).toBe("tiger");
    const grazers = Object.values(all).filter((c) => c.groups?.["ăn"]?.includes("cỏ")).map((c) => c.names[0]!);
    const meat = f.facts.find((x) => x.includes("ăn thịt"))!;
    for (const g of grazers) expect(meat.toLowerCase()).not.toContain(g);
    expect(f.plan.quiz?.question).toBe("Con nào ăn cỏ?");
  });
  it("con nào biết bay, con nào biết bơi", () => {
    const f = built({ by: "group", group: { key: "biết", values: ["bay", "bơi"] } });
    const s = stageOf(f);
    if (s.stage !== "groups") throw new Error(s.stage);
    for (const k of s.groups[0]!.items!) expect(all[k]!.groups!["biết"]).toEqual(["bay"]);
    for (const k of s.groups[1]!.items!) expect(all[k]!.groups!["biết"]).toEqual(["bơi"]);
  });
  it("cá sống ở đâu: có cá, có thêm nhóm trên cạn để đối chiếu", () => {
    const s = stageOf(built({ by: "group", components: ["fish"], group: { key: "sống", values: [] } }));
    expect(s.stage === "groups" && s.groups[0]!.items![0]).toBe("fish");
    expect(s.stage === "groups" && s.groups).toHaveLength(2);
  });
  it("voi có mấy chân: con voi đứng một mình, chọn khối số", () => {
    const s = stageOf(built({ by: "count", components: ["elephant"], count: "chân" }));
    expect(props(s)).toEqual(["elephant"]);
    expect(s.quiz!.choices.find((c) => c.correct)).toMatchObject({ number: 4 });
  });
  it("vòi voi để làm gì: không bày tai người", () => expect(props(stageOf(built({ by: "parts", components: ["elephant"] })))).toEqual(["elephant"]));
  it("gà con lớn lên: hỏi từ gà con cũng ra chuyện con gà", () => {
    const f = built({ by: "stages", components: ["chick"] });
    expect(f.plan.steps).toHaveLength(3);
    expect(f.plan.quiz?.answer).toBe("Con gà");
    expect(props(stageOf(f))).toEqual(["egg", "chick", "chicken"]);
  });
});

describe("không đủ dữ liệu", () => {
  it.each([
    ["câu mở", { by: "open", components: ["elephant"] }],
    ["một con", { by: "weight", components: ["elephant"] }],
    ["một con nhắc hai lần", { by: "weight", components: ["elephant", "elephant"] }],
    ["thiếu số đo", { by: "speed", components: ["elephant", "bee"] }],
    ["mã lạ", { by: "weight", components: ["dragon", "fish"] }],
    ["trâu có mấy chân (mô hình chỉ có đầu)", { by: "count", components: ["buffalo"], count: "chân" }],
    ["chó ăn gì (chưa ghi)", { by: "eats", components: ["dog"] }],
    ["nhóm lạ", { by: "group", group: { key: "biết", values: ["hát"] } }],
  ] as [string, Partial<PackAsk>][])("%s → no_data", (_n, o) => expect(buildFact(ask(o), PACKS)).toEqual({ gap: "no_data" }));
  it("gói tắt thì component của nó không dùng được", () => expect(buildFact(ask({ by: "weight", components: ["elephant", "fish"] }), PACKS.filter((p) => p.id !== "animals"))).toEqual({ gap: "no_data" }));
});

describe("độ phủ: mọi tổ hợp có dữ liệu đều ra đúng cảnh", () => {
  const keys = Object.keys(all);
  const AMOUNT = { size: "weightKg", weight: "weightKg", height: "heightCm", length: "lengthCm", speed: "speedKmh" } as const;
  it("mọi cặp so sánh", () => {
    let n = 0;
    let told = 0;
    for (const [by, field] of Object.entries(AMOUNT) as [keyof typeof AMOUNT, (typeof AMOUNT)[keyof typeof AMOUNT]][])
      for (const a of keys) for (const b of keys) {
        const [x, y] = [all[a]!.amounts?.[field], all[b]!.amounts?.[field]];
        if (a === b || !x || !y) continue;
        const raw = buildFact(ask({ by, components: [a, b] }), PACKS);
        if ("gap" in raw) {
          // chỉ hai lý do được nhường cho câu trả lời ngắn: tốc độ khác gói, hoặc hình ngược với cân nặng
          expect(by === "size" || (by === "speed" && all[a]!.pack !== all[b]!.pack), `${a}/${b} ${by}`).toBe(true);
          told++;
          continue;
        }
        const f = raw;
        expect(props(stageOf(f))).toEqual([a, b]);
        if (Math.max(x, y) / Math.min(x, y) <= CLOSE || (by === "size" && !f.plan.quiz)) expect(f.plan.quiz, `${a}/${b}`).toBeUndefined();
        else expect(propOf(f.plan.quiz!.answer), `${a}/${b} ${by}`).toBe(x > y ? a : b);
        n++;
      }
    console.info(`[độ phủ] so sánh: ${n}, nhường câu ngắn: ${told}`);
    expect(n).toBeGreaterThan(1000);
    expect(told / (n + told)).toBeLessThan(0.05);
  }, 30_000);
  it("mọi thức ăn, số đếm, bộ phận, vòng đời, nhóm", () => {
    let n = 0;
    const groups = new Map<string, Set<string>>();
    for (const [k, c] of Object.entries(all)) {
      if (c.eats || c.groups?.["ăn"]) { expect(props(stageOf(built({ by: "eats", components: [k] })))).toContain(k); n++; }
      for (const [count, v] of Object.entries(c.counts ?? {})) { expect(stageOf(built({ by: "count", components: [k], count })).quiz!.choices.find((x) => x.correct)).toMatchObject({ number: v }); n++; }
      if (c.parts) { expect(props(stageOf(built({ by: "parts", components: [k] })))).toEqual([k]); n++; }
      if (c.stages) { stageOf(built({ by: "stages", components: [k] })); n++; }
      for (const [g, vs] of Object.entries(c.groups ?? {})) {
        stageOf(built({ by: "group", components: [k], group: { key: g, values: [] } })); n++;
        for (const v of vs) (groups.get(g) ?? groups.set(g, new Set()).get(g)!).add(v);
      }
    }
    for (const [key, vs] of groups) for (const v of vs) {
      const f = built({ by: "group", group: { key, values: [v] } });
      const quiz = stageOf(f).quiz!;
      const asked = f.plan.quiz!.question;
      for (const c of quiz.choices) {
        const has = (all[c.prop!]!.groups?.[key] ?? []).some((x) => asked.includes(`${key} ${x}`));
        expect(has, `${asked} ${c.label}`).toBe(c.correct);
      }
      n++;
    }
    console.info(`[độ phủ] còn lại: ${n}`);
    expect(n).toBeGreaterThan(80);
  });
});
