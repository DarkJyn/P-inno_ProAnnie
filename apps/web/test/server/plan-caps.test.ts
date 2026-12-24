// @vitest-environment node
import { describe, expect, it } from "vitest";
import { cappedPlanSchema } from "@/server/plan";

const base = { topic: "x", ageBand: "5-6", kind: "counting", keyIdea: "y" };

describe("cappedPlanSchema: things và quiz.choices", () => {
  it("nhận chuỗi ngắn, chặn chuỗi quá dài", () => {
    const quiz = { question: "Mấy?", kind: "choose", answer: "5" };
    expect(cappedPlanSchema.safeParse({ ...base, things: ["quả táo"], quiz: { ...quiz, choices: ["5", "6"] } }).success).toBe(true);
    expect(cappedPlanSchema.safeParse({ ...base, things: ["a".repeat(41)] }).success).toBe(false);
    expect(cappedPlanSchema.safeParse({ ...base, quiz: { ...quiz, choices: ["a".repeat(41)] } }).success).toBe(false);
  });
});

// Trần độ dài từng kiểm qua route /api/illustrate (đã bỏ); Studio vẫn dùng schema này nên giữ lại phép thử.
describe("cappedPlanSchema: trần độ dài", () => {
  const quiz = { question: "Mấy?", kind: "choose" as const, answer: "5" };
  it.each([
    ["topic > 120", { topic: "a".repeat(121) }],
    ["keyIdea > 200", { keyIdea: "a".repeat(201) }],
    ["step > 80", { steps: ["ok", "a".repeat(81)] }],
    ["quiz.question > 120", { quiz: { ...quiz, question: "a".repeat(121) } }],
    ["quiz.answer > 40", { quiz: { ...quiz, answer: "a".repeat(41) } }],
    ["data JSON > 500 ký tự", { data: { s: "a".repeat(500) } }],
  ])("chặn khi %s", (_n, patch) => {
    expect(cappedPlanSchema.safeParse({ ...base, ...patch }).success).toBe(false);
  });

  it("đúng mức trần thì nhận", () => {
    const plan = { ...base, topic: "a".repeat(120), keyIdea: "a".repeat(200), steps: ["a".repeat(80)], quiz: { ...quiz, question: "a".repeat(120), answer: "a".repeat(40) }, data: { s: "a".repeat(400) } };
    expect(cappedPlanSchema.safeParse(plan).success).toBe(true);
  });
});
