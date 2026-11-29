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
