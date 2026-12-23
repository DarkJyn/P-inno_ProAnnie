import { describe, expect, it } from "vitest";
import { AGE_BANDS, lessonSchema, type Lesson } from "../src";

const step = (i: number) => ({
  id: `s${i}`,
  say: "Bé làm giống Annie nhé",
  hints: ["Bé làm chậm thôi", "Bé nhìn tay Annie nhé"] as [string, string],
  praise: "Bé kiên nhẫn quá!",
  pace: "quick" as const,
  picture: "ball",
  show: { type: "annie" as const, action: "balance" as const },
});
const lesson = (n: number): Lesson => ({
  id: "x", title: "X", picture: "ball", ageBands: ["4-5"], kind: "body", intro: "Mình chơi nhé", materials: [],
  steps: Array.from({ length: n }, (_, i) => step(i)), ending: "Xong rồi!", risk: "green", origin: "handmade",
  review: { status: "draft" }, sources: [],
});

describe("lessonSchema", () => {
  it("có ageBand 4-5 và giữ giá trị cũ", () => expect(AGE_BANDS).toEqual(["4-5", "5-6", "lop1", "lop2"]));
  it("nhận bài 3 đến 7 bước", () => {
    expect(lessonSchema.safeParse(lesson(3)).success).toBe(true);
    expect(lessonSchema.safeParse(lesson(7)).success).toBe(true);
  });
  it("từ chối 2 bước, 8 bước", () => {
    expect(lessonSchema.safeParse(lesson(2)).success).toBe(false);
    expect(lessonSchema.safeParse(lesson(8)).success).toBe(false);
  });
  it("câu của bước tối đa 15 từ", () => {
    const l = lesson(3);
    l.steps[0]!.say = Array(15).fill("a").join(" ");
    expect(lessonSchema.safeParse(l).success).toBe(true);
    l.steps[0]!.say = Array(16).fill("a").join(" ");
    expect(lessonSchema.safeParse(l).success).toBe(false);
  });
});
