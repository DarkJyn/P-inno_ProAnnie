// @vitest-environment node
/**
 * Illustrator post-processing against the REAL EduKit schema + fixtures (all 12 kinds):
 * fallback retitling (#9), output gate (#3e) and quiz-answer fix (#5) must produce valid programs.
 */
import { describe, expect, it, vi } from "vitest";
import { VISUAL_KINDS, type VisualPlan } from "@proannie/contracts";
import { createIllustrator, quizAnswerFix, retitleRoot, validateProgram } from "@proannie/illustrator";
import { ILLUSTRATOR_BY_KIND, ILLUSTRATOR_FIXTURES, ILLUSTRATOR_SCHEMA, ILLUSTRATOR_SYSTEM_PROMPT } from "@/stage/illustratorAssets.generated";
import { illustratorConfig } from "@/server/illustrator";

const base = { systemPrompt: ILLUSTRATOR_SYSTEM_PROMPT, schema: ILLUSTRATOR_SCHEMA, fixtures: ILLUSTRATOR_FIXTURES };
const planFor = (kind: VisualPlan["kind"]): VisualPlan => ({
  topic: 'Vì sao "con mèo" lại kêu meo meo?',
  ageBand: "5-6",
  kind,
  keyIdea: "x",
  quiz: { question: "Hỏi?", kind: "choose", answer: "Đáp án lạ" },
});
async function run(it: AsyncIterable<string>) {
  let s = "";
  for await (const c of it) s += c;
  return s;
}

describe.each(VISUAL_KINDS)("kind %s", (kind) => {
  const fx = ILLUSTRATOR_FIXTURES[kind];

  it("fixtures are solvable as-is (no quiz fix needed)", () => {
    expect(quizAnswerFix(fx, ILLUSTRATOR_SCHEMA, { ...planFor(kind), quiz: undefined })).toBe("");
  });

  it("fixture passes the output gate unchanged when the model returns it", async () => {
    const ill = createIllustrator({ ...base, apiKey: "k", _generate: async function* () { yield fx; } });
    const out = await run(ill.stream({ ...planFor(kind), quiz: undefined }));
    expect(out).toBe(fx);
  });

  it("fallback is retitled to the topic and stays valid", async () => {
    expect(retitleRoot(fx, ILLUSTRATOR_SCHEMA, "Chủ đề")).toMatch(/^root = Scene\("Chủ đề", /);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const ill = createIllustrator({ ...base, apiKey: "k", _generate: async function* () { yield "Một bài văn dài..."; } });
    const out = await run(ill.stream(planFor(kind)));
    warn.mockRestore();
    expect(out).not.toContain("bài văn");
    expect(out).toContain(fx);
    expect(validateProgram(out, ILLUSTRATOR_SCHEMA)).toEqual({ ok: true, errors: [] });
    expect(out).toMatch(/\nroot = Scene\("Vì sao \\"con mèo\\" lại kêu meo meo\?"/);
  });

  it("unsolvable quiz in a valid program gets a corrective statement that keeps it valid", () => {
    const broken = fx.replace(/(Quiz\([\s\S]*?\],\s*)"[^"]*"/, '$1"không có"');
    if (broken === fx) return; // fixture without a Quiz
    const fix = quizAnswerFix(broken, ILLUSTRATOR_SCHEMA, planFor(kind));
    expect(fix).not.toBe("");
    const out = `${broken}\n${fix}`;
    expect(validateProgram(out, ILLUSTRATOR_SCHEMA).ok).toBe(true);
    expect(fix).toContain('"Đáp án lạ"');
  });
});

describe("cấu hình thật của Illustrator (prompt theo kind + luật Diorama)", () => {
  const cfg = illustratorConfig();
  const rainPlan: VisualPlan = {
    topic: "Vì sao trời mưa?",
    ageBand: "5-6",
    kind: "cycle",
    keyIdea: "Nước bốc hơi thành mây rồi rơi xuống",
    steps: ["Nắng sưởi ấm biển", "Nước bốc hơi", "Hơi nước thành mây", "Mây nặng thành mưa"],
    quiz: { question: "Mây được tạo từ gì?", kind: "choose", answer: "Hơi nước" },
  };
  const gen = (text: string) =>
    createIllustrator({
      ...cfg,
      apiKey: "k",
      _generate: async function* (a) {
        seen.push(a);
        yield text;
      },
    });
  const seen: { systemPrompt: string; userMessage: string }[] = [];

  it.each(VISUAL_KINDS)("kind %s: prompt riêng ngắn hơn prompt chung, fixture qua được cổng của kind", async (kind) => {
    const own = ILLUSTRATOR_BY_KIND[kind];
    expect(own.systemPrompt.length).toBeLessThan(ILLUSTRATOR_SYSTEM_PROMPT.length * 0.65);
    expect(validateProgram(ILLUSTRATOR_FIXTURES[kind], own.schema)).toEqual({ ok: true, errors: [] });
    seen.length = 0;
    const out = await run(gen(ILLUSTRATOR_FIXTURES[kind]).stream({ ...planFor(kind), quiz: undefined }));
    expect(out).toBe(ILLUSTRATOR_FIXTURES[kind]);
    expect(seen[0]!.systemPrompt).toBe(own.systemPrompt);
  });

  it("Diorama rút gọn đúng số bước: giữ nguyên, không nối gì", async () => {
    const good = 'root = Scene("Vì sao trời mưa?", [rain], "rain")\nrain = Diorama("coast", [["sun_shine"], ["evaporate"], ["cloud_form"], ["cloud_dark", "rain"]], true, "steam")';
    seen.length = 0;
    expect(await run(gen(good).stream(rainPlan))).toBe(good);
    expect(seen[0]!.userMessage).toMatch(/Diorama/);
  });

  it("đáp án câu đố sai khóa được sửa theo kế hoạch", async () => {
    const wrong = 'root = Scene("Vì sao trời mưa?", [rain], "rain")\nrain = Diorama("coast", [["sun_shine"], ["evaporate"], ["cloud_form"], ["cloud_dark", "rain"]], true, "hoi nuoc")';
    const out = await run(gen(wrong).stream(rainPlan));
    expect(out).toContain('\nrain = Diorama("coast", [["sun_shine"], ["evaporate"], ["cloud_form"], ["cloud_dark", "rain"]], true, "steam")');
    expect(validateProgram(out, ILLUSTRATOR_SCHEMA).ok).toBe(true);
  });

  it("Diorama lệch số bước: rơi về vòng 2D dựng từ chính plan.steps, không phải fixture mưa", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const butterfly: VisualPlan = { ...rainPlan, topic: "Vòng đời của bướm", steps: ["Trứng bướm", "Sâu bướm", "Nhộng", "Bướm bay"], quiz: undefined };
    const short = 'root = Scene("Bướm", [d])\nd = Diorama("meadow", [["day"], ["night"]], true)';
    const out = await run(gen(short).stream(butterfly));
    warn.mockRestore();
    expect(out).toContain('// fallback\nroot = Scene("Vòng đời của bướm", [main]');
    expect(out).toContain('main = Cycle([{label: "Trứng bướm", picture: "egg"}');
    expect(out).not.toContain("evaporate");
    expect(validateProgram(out, ILLUSTRATOR_SCHEMA).ok).toBe(true);
  });

  it("AI dùng Diorama cho kind không phải hiện tượng: bị schema của kind chặn", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const out = await run(gen('root = Scene("Đếm", [d])\nd = Diorama("meadow", [["day"], ["night"]])').stream(planFor("counting")));
    warn.mockRestore();
    expect(out).toContain("// fallback\n" + ILLUSTRATOR_FIXTURES.counting);
  });
});
