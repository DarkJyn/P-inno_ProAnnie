// @vitest-environment node
/** Câu đố phải khớp với thứ đang bày trên bàn: không hỏi con số nào bé không đếm được trên đó. */
import { describe, expect, it } from "vitest";
import { compileStage } from "@proannie/edukit/stage";
import { MOCK_SAMPLE_QUESTIONS, matchMockAnswer } from "@/voice/mockScript";
import { ANNIE_SYSTEM_INSTRUCTION } from "@/voice/persona";

const numbers = (s: string) => s.match(/\d+/g) ?? [];

describe("câu đố khớp với bàn", () => {
  it.each(MOCK_SAMPLE_QUESTIONS)("%s", (question) => {
    const { plan } = matchMockAnswer(question);
    const onDesk = new Set(numbers(JSON.stringify([plan!.topic, plan!.steps, plan!.data])));
    for (const n of numbers(plan!.quiz?.question ?? "")) expect(onDesk).toContain(n);
  });
  it("chia kẹo, đồng hồ, so sánh: đáp án đọc được ngay trên bàn", () => {
    const answer = (q: string) => matchMockAnswer(q).plan!.quiz!.answer;
    expect(answer("Chia đều 6 cái kẹo cho 2 bạn")).toBe("3");
    expect(answer("Xem đồng hồ thế nào?")).toBe("3 giờ");
    expect(answer("Số nào lớn hơn, 5 hay 3?")).toBe("5");
  });
  it.each(["Chia đều 6 cái kẹo cho 2 bạn", "Xem đồng hồ thế nào?", "Số nào lớn hơn, 5 hay 3?"])("%s: vẫn chạm chọn được, đúng một đáp án", (q) => {
    const quiz = compileStage(matchMockAnswer(q).plan!)!.quiz!;
    expect(quiz.mode).not.toBe("voice");
    expect(quiz.choices.filter((c) => c.correct)).toHaveLength(1);
  });
  it("persona dặn model thật cùng một luật, cho mọi dạng", () => {
    expect(ANNIE_SYSTEM_INSTRUCTION).toMatch(/Mọi kind: con số trong câu đố/);
  });
});
