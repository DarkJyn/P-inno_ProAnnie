import { VISUAL_KINDS, type VisualKind, type VisualPlan } from "@proannie/contracts";
import { describe, expect, it } from "vitest";
import { compileStage, type StageScript } from "../src/stage";
import { BENCH, MOCK } from "./stage-fixtures";

const ALL = [...BENCH, ...MOCK];

type Extra = Partial<VisualPlan> & { things?: string[]; quiz?: Record<string, unknown> };
const plan = (kind: VisualKind, extra: Extra = {}): VisualPlan =>
  ({ topic: "Câu hỏi", ageBand: "5-6", kind, keyIdea: "Ý chính", ...extra }) as VisualPlan;
const ask = (question: string, answer: string, choices?: string[]) => ({ question, kind: "choose" as const, answer, ...(choices ? { choices } : {}) });
const byTopic = (topic: string) => compileStage(ALL.find((p) => p.topic === topic)!)!;
const answers = (s: StageScript) => s.quiz!.choices.map((c) => c.prop ?? c.number ?? c.glyph ?? c.target).sort();
const right = (s: StageScript) => s.quiz!.choices.filter((c) => c.correct).map((c) => c.prop ?? c.number ?? c.glyph ?? c.target);

/** Mỗi dạng: một kế hoạch đủ dữ liệu và một kế hoạch thiếu. */
const CASES: Record<VisualKind, [VisualPlan, string, VisualPlan]> = {
  counting: [plan("counting", { data: { a: 3, b: 2, op: "+" }, things: ["con vịt"] }), "groups", plan("counting", { topic: "Đếm số" })],
  number_line: [plan("number_line", { data: { start: 6, jump: 3 } }), "trail", plan("number_line", { data: { a: 6 } })],
  part_whole: [plan("part_whole", { data: { whole: 8, parts: [5, 3] } }), "groups", plan("part_whole", { data: { whole: 8 } })],
  equal_groups: [plan("equal_groups", { data: { groups: 4, perGroup: 3 } }), "groups", plan("equal_groups", { data: { groups: 4 } })],
  fraction: [plan("fraction", { data: { numerator: 1, denominator: 4 } }), "hero", plan("fraction")],
  process_steps: [plan("process_steps", { steps: ["Gieo hạt", "Hạt nảy mầm"] }), "nature", plan("process_steps", { steps: ["Làm ướt", "Lau khô"] })],
  cycle: [plan("cycle", { steps: ["Trứng", "Sâu bướm", "Kén", "Bướm"] }), "trail", plan("cycle")],
  labeled_scene: [plan("labeled_scene", { topic: "Con cá" }), "hero", plan("labeled_scene", { topic: "Cái máy" })],
  compare: [plan("compare", { data: { left: 7, right: 4 } }), "groups", plan("compare", { topic: "Con voi có to không?" })],
  timeline: [plan("timeline", { data: { count: 7 } }), "trail", plan("timeline")],
  clock: [plan("clock", { data: { hour: 3 } }), "hero", plan("clock", { topic: "Xem giờ" })],
  shapes: [plan("shapes", { topic: "Hình vuông có mấy cạnh?" }), "hero", plan("shapes", { topic: "Khối cầu là gì?" })],
  phonics: [plan("phonics", { data: { parts: ["b", "a"], tone: "huyền", word: "bà" } }), "blocks", plan("phonics", { data: { parts: ["b", "a"] } })],
  sorting: [plan("sorting", { data: { groups: [["cá"], ["con bò", "con thỏ"]] } }), "groups", plan("sorting", { steps: ["Dưới nước", "Trên cạn"] })],
  measure: [plan("measure", { steps: ["Bút chì dài 6 ô", "Bút sáp dài 4 ô"] }), "lineup", plan("measure", { steps: ["Bút chì dài", "Bút sáp ngắn"] })],
  pictograph: [plan("pictograph", { steps: ["Đếm táo: 5", "Đếm cam: 3"] }), "groups", plan("pictograph", { steps: ["Đếm táo", "Đếm cam"] })],
  food_chain: [plan("food_chain", { steps: ["Cỏ", "Thỏ ăn cỏ", "Cáo ăn thỏ"] }), "trail", plan("food_chain")],
};

describe("compileStage: mỗi dạng một ca đủ, một ca thiếu", () => {
  it.each(VISUAL_KINDS)("%s", (kind) => {
    const [full, stage, missing] = CASES[kind];
    const script = compileStage(full);
    expect(script?.stage).toBe(stage);
    expect(script!.beats.length).toBeGreaterThan(0);
    expect(compileStage(missing)).toBeNull();
  });
});

describe("compileStage trên 40 kế hoạch thật", () => {
  it("chỉ 'bốn mùa' và phân loại thiếu thành viên là không dựng được", () => {
    expect(ALL).toHaveLength(40);
    const missing = ALL.filter((p) => !compileStage(p)).map((p) => p.topic);
    expect(missing).toEqual(["Bốn mùa trong năm", "Con vật sống ở đâu?"]);
  });

  it("câu đố chạm được luôn có đúng một đáp án, tối đa 4 lựa chọn khác nhau; voice thì rỗng", () => {
    for (const p of ALL) {
      const quiz = compileStage(p)?.quiz;
      if (!quiz) continue;
      if (quiz.mode === "voice") {
        expect(quiz.choices, p.topic).toEqual([]);
        continue;
      }
      expect(quiz.choices.filter((c) => c.correct), p.topic).toHaveLength(1);
      expect(quiz.choices.length, p.topic).toBeGreaterThanOrEqual(2);
      expect(quiz.choices.length, p.topic).toBeLessThanOrEqual(quiz.mode === "scene" ? 4 : 3);
      for (const c of quiz.choices) {
        expect([c.prop, c.number, c.glyph, c.target].filter((v) => v !== undefined), p.topic).toHaveLength(1);
      }
      expect(new Set(quiz.choices.map((c) => c.prop ?? c.number ?? c.glyph ?? c.target)).size).toBe(quiz.choices.length);
    }
  });

  it("thiên nhiên: mưa, ngày đêm, ếch, cây, cầu vồng", () => {
    const places = ALL.map((p) => compileStage(p)).filter((s) => s?.stage === "nature").map((s) => (s as { place: string }).place);
    expect(places.sort()).toEqual(["coast", "garden", "meadow", "meadow", "pond", "pond"]);
    expect(byTopic("Vì sao trời mưa?").quiz).toMatchObject({ mode: "scene" });
    expect(right(byTopic("Vì sao trời mưa?"))).toEqual(["steam"]);
  });

  it("đáp án gồm hai vật → voice", () => {
    expect(byTopic("Cây lớn lên như thế nào?").quiz).toMatchObject({ mode: "voice", choices: [] });
  });

  it("đồng hồ: số chỉ trong 1–12", () => {
    expect(answers(byTopic("3 giờ là kim chỉ ở đâu?"))).toEqual([10, 11, 12]);
    const one = compileStage(plan("clock", { data: { hour: 1 }, quiz: ask("Mấy giờ?", "1 giờ") }))!;
    expect(answers(one)).toEqual([1, 2, 3]);
  });

  it("'2 hay 4' lấy đúng hai số trong câu hỏi", () => {
    const s = byTopic("Số nào lớn hơn: 5 hay 3?");
    expect(answers(s)).toEqual([2, 4]);
    expect(right(s)).toEqual([4]);
  });

  it("phép trừ, tia số, lớp có bạn nữ và bạn nam", () => {
    expect(byTopic("Bé còn mấy cái bánh?")).toMatchObject({ stage: "groups", takeAway: 3, groups: [{ prop: "cookie", count: 7 }] });
    expect(byTopic("10 trừ 4 bằng mấy?")).toMatchObject({ stage: "trail", hop: { from: 10, to: 6 } });
    expect(byTopic("Lớp có 9 bạn, 4 bạn nữ thì mấy bạn nam?")).toMatchObject({
      groups: [{ prop: "girl", count: 4 }, { prop: "boy", count: 5 }],
    });
  });

  it("tuần lễ: bảy viên đá đánh số", () => {
    const s = byTopic("Một tuần có mấy ngày?");
    expect(s.stage === "trail" && s.nodes.map((n) => n.number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
});

describe("compileStage: thà không có hình còn hơn hình sai", () => {
  it("toán lệch → bad_math, câu đố trả lời bằng lời", () => {
    const s = compileStage(plan("counting", { data: { a: 3, b: 2, op: "+" }, quiz: ask("Có tất cả mấy?", "6") }))!;
    expect(s.gaps).toContain("bad_math");
    expect(s.quiz).toMatchObject({ mode: "voice", choices: [] });
  });

  it("dữ liệu mâu thuẫn hoặc quá lớn → null", () => {
    expect(compileStage(plan("part_whole", { data: { whole: 8, parts: [5, 2] } }))).toBeNull();
    expect(compileStage(plan("equal_groups", { data: { total: 10, groups: 3 } }))).toBeNull();
    expect(compileStage(plan("counting", { data: { a: 15, b: 9, op: "+" } }))).toBeNull();
    expect(compileStage(plan("counting", { data: { a: 3, b: 7, op: "-" } }))).toBeNull();
    expect(compileStage(plan("number_line", { data: { a: 2, b: 18 } }))).toBeNull();
    expect(compileStage(plan("clock", { data: { hour: 30 } }))).toBeNull();
  });

  it("vật cụ thể chưa có hình thì không thay bằng quả táo", () => {
    expect(compileStage(plan("counting", { topic: "Có mấy con công?", data: { a: 3 } }))).toBeNull();
    expect(compileStage(plan("counting", { data: { a: 3 }, things: ["con công"] }))).toBeNull();
  });

  it("đường số dài chỉ hiện đoạn quanh phép nhảy", () => {
    const s = compileStage(plan("number_line", { data: { a: 45, b: 3, op: "+" } }))!;
    expect(s.stage === "trail" && s.nodes.length <= 12 && s.nodes.some((n) => n.number === 48)).toBe(true);
    expect(s).toMatchObject({ hop: { from: 45, to: 48 } });
  });

  it("câu hỏi mở không lấy vật cùng nhóm làm phương án sai", () => {
    const s = compileStage(plan("labeled_scene", { topic: "Con chim", quiz: ask("Con nào biết bay?", "Con chim") }))!;
    expect(s.quiz!.mode).toBe("voice");
  });

  it("quiz.choices của model được ưu tiên", () => {
    const s = compileStage(plan("labeled_scene", { topic: "Con cá", quiz: ask("Con nào bơi?", "Con cá", ["Con mèo", "Con cá", "Con chó"]) }))!;
    expect(answers(s)).toEqual(["cat", "dog", "fish"]);
    expect(right(s)).toEqual(["fish"]);
  });

  it("câu đố vòng đời: phương án sai là con vật khác hẳn, không bao giờ là tuổi khác của chính con vật đó", () => {
    const FROG = ["Trứng ếch", "Nòng nọc", "Ếch con", "Ếch lớn"];
    const BUTTERFLY = ["Trứng", "Sâu bướm", "Kén", "Con bướm"];
    const HEN = ["Quả trứng", "Gà con", "Con gà"];
    const cases: [string[], VisualPlan["quiz"], string, string[]][] = [
      [FROG, ask("Ếch con lúc nhỏ gọi là gì?", "Nòng nọc"), "tadpole", ["egg", "frog"]],
      [FROG, ask("Nòng nọc lớn lên thành con gì?", "Con ếch", ["Nòng nọc", "Con ếch", "Trứng ếch"]), "frog", ["egg", "tadpole"]],
      [FROG, ask("Đầu tiên ếch là gì?", "Quả trứng"), "egg", ["tadpole", "frog"]],
      [BUTTERFLY, ask("Cuối cùng sâu thành con gì?", "Con bướm"), "butterfly", ["egg", "caterpillar", "cocoon", "chrysalis"]],
      [HEN, ask("Trứng nở ra con gì?", "Gà con"), "chick", ["egg", "chicken"]],
    ];
    for (const [steps, quiz, key, family] of cases) {
      const s = compileStage(plan("cycle", { topic: "Vòng đời", steps, quiz }))!;
      expect(s.quiz!.mode, quiz!.question).toBe("props");
      expect(right(s)).toEqual([key]);
      expect(answers(s)).toHaveLength(3);
      for (const k of family) expect(answers(s), quiz!.question).not.toContain(k);
    }
  });

  it("câu đố vòng đời giữ phương án của model nếu là con vật khác", () => {
    const s = compileStage(plan("cycle", { steps: ["Trứng ếch", "Nòng nọc", "Con ếch"], quiz: ask("Nòng nọc lớn lên thành con gì?", "Con ếch", ["Con ếch", "Con cá", "Nòng nọc"]) }))!;
    expect(answers(s)).toContain("fish");
    expect(answers(s)).toHaveLength(3);
    expect(answers(s)).not.toContain("tadpole");
  });

  it("không ném lỗi với data rác", () => {
    const junk: unknown[] = [null, 7, "x", [], { a: {}, b: [], parts: "no", groups: [null, 3], word: 5, hour: "??", count: 1e9 }, { groups: [{}, {}], parts: [null] }];
    for (const kind of VISUAL_KINDS) {
      for (const data of junk) {
        const bad = { ...plan(kind), data, steps: [1, null, "x"], things: 3, quiz: { question: 4, answer: {} } };
        expect(() => compileStage(bad as unknown as VisualPlan)).not.toThrow();
      }
    }
    expect(compileStage(null as unknown as VisualPlan)).toBeNull();
    expect(compileStage({ kind: "toString" } as unknown as VisualPlan)).toBeNull();
  });
});

describe("một vật đứng một mình", () => {
  const plan = { topic: "Con voi có những gì?", ageBand: "5-6" as const, kind: "labeled_scene" as const, keyIdea: "Tai voi rất to.", steps: ["Đôi tai to", "Cái mũi dài"], things: ["con voi"] };
  it("data.solo: không bày tai, mũi người cạnh con voi", () => {
    expect(compileStage({ ...plan, data: { solo: true } })).toMatchObject({ stage: "hero", hero: { type: "thing", prop: "elephant", parts: [] }, beats: [{ items: [] }, { items: [] }] });
  });
  it("không có solo thì như cũ", () => expect(compileStage(plan)).toMatchObject({ hero: { parts: ["ear", "nose"] } }));
});

describe("so sánh có số liệu", () => {
  const plan2 = (data?: Record<string, unknown>, things = ["con voi", "con cá"]) => plan("compare", { topic: "Con voi với con cá, con nào nặng hơn?", steps: ["Con voi", "Con cá", "Voi nặng hơn"], things, ...(data ? { data } : {}) } as Extra);
  const old = compileStage(plan2());
  it("không có by thì kết quả y như cũ", () => {
    expect(old).toMatchObject({ stage: "lineup", beats: [{ items: [0] }, { items: [1] }, { items: [0, 1] }] });
    expect((old as { items: unknown }).items).toEqual([{ prop: "elephant", units: 0 }, { prop: "fish", units: 0 }]);
    expect(old).not.toHaveProperty("by");
  });
  it.each(["weight", "speed", "height", "length"])("%s: giữ số liệu theo đúng thứ tự vật", (by) =>
    expect(compileStage(plan2({ by, amounts: [4000, 1] }))).toMatchObject({ by, items: [{ prop: "elephant", units: 0, amount: 4000 }, { prop: "fish", units: 0, amount: 1 }] }));
  it.each([
    ["by lạ", { by: "smell", amounts: [4000, 1] }],
    ["thiếu amounts", { by: "weight" }],
    ["một số", { by: "weight", amounts: [4000] }],
    ["ba số", { by: "weight", amounts: [1, 2, 3] }],
    ["số không dương", { by: "weight", amounts: [4000, 0] }],
    ["không phải số", { by: "weight", amounts: ["nặng", 1] }],
    ["bằng nhau", { by: "weight", amounts: [5, 5] }],
  ])("%s thì bỏ by, ra cảnh cũ", (_n, data) => expect(compileStage(plan2(data))).toEqual(old));
  it("ba vật thì không biết số nào của vật nào: bỏ by", () => expect(compileStage(plan2({ by: "weight", amounts: [4000, 1] }, ["con voi", "con cá", "con mèo"]))).not.toHaveProperty("by"));
});
