/**
 * Chế độ mẫu của Studio (không cần key): lời Annie từ kịch bản voice mock, và chương trình OpenUI Lang
 * "tổng hợp" từ plan.data cho dạng toán (đếm, tia số, chia đều) để số liệu khớp câu hỏi của bé,
 * các dạng còn lại dùng fixture EduKit (đổi tiêu đề theo câu hỏi).
 */
import type { VisualPlan } from "@proannie/contracts";
import { retitleRoot } from "@proannie/illustrator";
import { ILLUSTRATOR_FIXTURES, ILLUSTRATOR_SCHEMA } from "@/stage/illustratorAssets.generated";
import type { MockAnswer } from "@/voice/mockScript";

/** Lời Annie: câu mở, các bước đánh số (khớp plan.steps), câu hỏi cuối. */
export function mockReplyText(a: MockAnswer): string {
  const parts: string[] = [a.intro];
  if (a.stepLines.length) parts.push(a.stepLines.map((l, i) => `${i + 1}. ${l}`).join("\n"));
  if (a.outro) parts.push(a.outro);
  return parts.join("\n\n");
}

const q = (s: string) => JSON.stringify(s);

function int(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : null;
}

/** 3 lựa chọn số quanh đáp án, không âm, không trùng. */
function numericChoices(answer: string): string[] | null {
  if (!/^\d{1,3}$/.test(answer)) return null;
  const n = Number(answer);
  const base = n === 0 ? 0 : n - 1;
  return [base, base + 1, base + 2].map(String);
}

function quizLine(plan: VisualPlan, icon: string): string | null {
  const quiz = plan.quiz;
  const choices = quiz && numericChoices(quiz.answer);
  if (!quiz || !choices) return null;
  return `quiz = Quiz(${q(quiz.question)}, [${choices.map(q).join(", ")}], ${q(quiz.answer)}, "count", ${q(icon)})`;
}

function synthesize(plan: VisualPlan): string | null {
  const d = plan.data ?? {};
  if (plan.kind === "counting" && d.op === "+") {
    const a = int(d.a, 0, 10);
    const b = int(d.b, 0, 10);
    const quiz = quizLine(plan, "apple");
    if (a === null || b === null || !quiz) return null;
    return [
      `root = Scene(${q(`Cùng đếm: ${a} + ${b}`)}, [count, quiz], "apple")`,
      `count = CountingObjects("apple", [${a}, ${b}], "+", ${q(`${a} quả thêm ${b} quả`)}, false)`,
      quiz,
    ].join("\n");
  }
  if (plan.kind === "number_line" && d.op === "-") {
    const a = int(d.a, 1, 20);
    const b = int(d.b, 0, 20);
    const quiz = quizLine(plan, "frog");
    if (a === null || b === null || b > a || !quiz) return null;
    return [
      `root = Scene(${q(`Ếch nhảy lùi: ${a} - ${b}`)}, [line, quiz], "frog")`,
      `line = NumberLine(0, ${Math.max(10, a)}, ${a}, ${-b}, ${q(`${a} - ${b}`)})`,
      quiz,
    ].join("\n");
  }
  if (plan.kind === "equal_groups" && typeof d.total === "number") {
    const groups = int(d.groups, 1, 10);
    const each = int(d.each, 1, 10);
    const quiz = quizLine(plan, "candy");
    if (groups === null || each === null || !quiz) return null;
    return [
      `root = Scene(${q(`Chia đều ${d.total} cái kẹo`)}, [groups, quiz], "candy")`,
      `groups = EqualGroups(${groups}, ${each}, "candy", "divide", false, ${q(`${d.total} kẹo chia ${groups} bạn`)})`,
      quiz,
    ].join("\n");
  }
  return null;
}

/** Chương trình OpenUI Lang mẫu cho plan (luôn parse được: synth hoặc fixture + tiêu đề theo câu hỏi). */
export function mockProgram(plan: VisualPlan): string {
  const synth = synthesize(plan);
  if (synth) return synth;
  const fixture = ILLUSTRATOR_FIXTURES[plan.kind];
  const title = retitleRoot(fixture, ILLUSTRATOR_SCHEMA, plan.topic);
  const [first = "", ...rest] = fixture.split("\n");
  return title && first.startsWith("root = ") ? [title, ...rest].join("\n") : fixture;
}
