import { describe, expect, it } from "vitest";
import { VISUAL_KINDS, liveFunctionDeclarations, quizResultMessage, visualPlanSchema } from "../src";

describe("contracts", () => {
  it("has 17 visual kinds", () => expect(VISUAL_KINDS).toHaveLength(17));

  it("accepts a valid plan", () => {
    const r = visualPlanSchema.safeParse({
      topic: "Vì sao trời mưa?",
      ageBand: "5-6",
      kind: "cycle",
      keyIdea: "Nước bay lên thành mây rồi rơi xuống thành mưa",
      steps: ["Nắng làm nước bay hơi", "Hơi nước thành mây", "Mây nặng thì mưa"],
      quiz: { question: "Mưa từ đâu rơi xuống?", kind: "choose", answer: "mây" },
    });
    expect(r.success).toBe(true);
  });

  it("rejects unknown kind and >5 steps", () => {
    expect(visualPlanSchema.safeParse({ topic: "x", ageBand: "5-6", kind: "pie", keyIdea: "y" }).success).toBe(false);
    expect(
      visualPlanSchema.safeParse({ topic: "x", ageBand: "5-6", kind: "cycle", keyIdea: "y", steps: ["1", "2", "3", "4", "5", "6"] }).success,
    ).toBe(false);
  });

  it("declares show_visual kinds matching VISUAL_KINDS", () => {
    const enumKinds = liveFunctionDeclarations[0].parameters.properties.kind.enum;
    expect(enumKinds).toEqual([...VISUAL_KINDS]);
  });

  it("formats quiz result", () => expect(quizResultMessage("3", true)).toBe("[Bé chọn: 3 — đúng]"));
});

describe("contracts: trường cho bàn học 3D", () => {
  const base = { topic: "x", ageBand: "5-6", kind: "counting", keyIdea: "y" };
  const quiz = { question: "Mấy?", kind: "choose", answer: "5" };

  it("things (≤5) và quiz.choices (≤3) là tùy chọn", () => {
    const r = visualPlanSchema.parse({ ...base, things: ["quả táo"], quiz: { ...quiz, choices: ["4", "5", "6"] } });
    expect(r.things).toEqual(["quả táo"]);
    expect(r.quiz?.choices).toEqual(["4", "5", "6"]);
    expect(visualPlanSchema.safeParse(base).success).toBe(true);
    expect(visualPlanSchema.safeParse({ ...base, things: ["1", "2", "3", "4", "5", "6"] }).success).toBe(false);
    expect(visualPlanSchema.safeParse({ ...base, quiz: { ...quiz, choices: ["1", "2", "3", "4"] } }).success).toBe(false);
  });

  it("khai báo cho Live có hai trường và tên khóa data", () => {
    const props = liveFunctionDeclarations[0].parameters.properties;
    expect(props.things.type).toBe("ARRAY");
    expect(props.quiz.properties.choices.type).toBe("ARRAY");
    expect(props.data.description).toContain("sorting {groups");
  });
});
