// @vitest-environment node
/**
 * Illustrator post-processing against the REAL EduKit schema + fixtures (all 12 kinds):
 * fallback retitling (#9), output gate (#3e) and quiz-answer fix (#5) must produce valid programs.
 */
import { describe, expect, it, vi } from "vitest";
import { VISUAL_KINDS, type VisualPlan } from "@proannie/contracts";
import { createIllustrator, quizAnswerFix, retitleRoot, validateProgram } from "@proannie/illustrator";
import { ILLUSTRATOR_FIXTURES, ILLUSTRATOR_SCHEMA, ILLUSTRATOR_SYSTEM_PROMPT } from "@/stage/illustratorAssets.generated";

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
