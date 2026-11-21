import { createParser, type LibraryJSONSchema } from "@openuidev/lang-core";
import { describe, expect, test } from "vitest";
import { quizAnswerFix, retitleRoot, validateProgram } from "../src/index";
import { plan, stubFixtures, stubSchema } from "./stub";

const parse = (text: string) => createParser(stubSchema as LibraryJSONSchema, "Scene").parse(text);
type Node = { typeName: string; statementId?: string; props: Record<string, unknown> };
function findQuiz(text: string): Node | undefined {
  const root = parse(text).root as unknown as Node;
  return (root.props.children as Node[]).find((c) => c?.typeName === "Quiz");
}
const quizPlan = (answer: string) => ({ ...plan, quiz: { question: "Có mấy quả táo?", kind: "count" as const, answer } });

describe("quizAnswerFix", () => {
  test("answer among choices (after trim/lowercase/NFC) → no fix", () => {
    const text = `root = Scene("A", [q])\nq = Quiz("Hỏi?", ["Hơi nước", "Khói"], "  HƠI NƯỚC ")`;
    expect(quizAnswerFix(text, stubSchema, quizPlan("Hơi nước"))).toBe("");
    // NFD vs NFC spelling of the same label
    const nfd = `root = Scene("A", [q])\nq = Quiz("Hỏi?", ["${"Hơi nước".normalize("NFD")}", "Khói"], "Hơi nước")`;
    expect(quizAnswerFix(nfd, stubSchema, quizPlan("Hơi nước"))).toBe("");
  });

  test("answer not among choices, plan answer is → answer replaced by that choice", () => {
    const text = `root = Scene("A", [d, q])\nd = Dots(3)\nq = Quiz("Có mấy?", ["2", "3", "4"], "ba")`;
    const fix = quizAnswerFix(text, stubSchema, quizPlan("3"));
    expect(fix).toMatch(/^q = Quiz\(/);
    const out = `${text}\n${fix}`;
    expect(validateProgram(out, stubSchema).ok).toBe(true);
    const q = findQuiz(out)!;
    expect(q.props.answer).toBe("3");
    expect(q.props.choices).toEqual(["2", "3", "4"]);
    expect(q.props.question).toBe("Có mấy?");
  });

  test("{label} choices are matched by label", () => {
    const text = `root = Scene("A", [q])\nq = Quiz("Mây?", [{label: "Hơi nước", picture: "steam"}, {label: "Khói"}], "nước")`;
    const out = `${text}\n${quizAnswerFix(text, stubSchema, quizPlan("hơi nước"))}`;
    const q = findQuiz(out)!;
    expect(q.props.answer).toBe("Hơi nước");
    expect(q.props.choices).toEqual([{ label: "Hơi nước", picture: "steam" }, { label: "Khói" }]);
  });

  test("neither answer nor plan answer among choices → last choice becomes plan answer", () => {
    const text = `root = Scene("A", [d, q])\nd = Dots(3)\nq = Quiz("Có mấy?", ["1", "2"], "5", "count")`;
    const out = `${text}\n${quizAnswerFix(text, stubSchema, quizPlan("3"))}`;
    expect(validateProgram(out, stubSchema).ok).toBe(true);
    const q = findQuiz(out)!;
    expect(q.props.choices).toEqual(["1", "3"]);
    expect(q.props.answer).toBe("3");
    expect(q.props.kind).toBe("count");
  });

  test("inline Quiz (no own statement) → parent statement is redefined", () => {
    const text = `root = Scene("A", [d, Quiz("Có mấy?", ["2", "3"], "bốn")])\nd = Dots(3)`;
    const fix = quizAnswerFix(text, stubSchema, quizPlan("3"));
    expect(fix).toMatch(/^root = Scene\("A", \[d, Quiz\(/);
    const out = `${text}\n${fix}`;
    expect(validateProgram(out, stubSchema).ok).toBe(true);
    expect(findQuiz(out)!.props.answer).toBe("3");
  });

  test("quotes in strings are escaped", () => {
    const text = `root = Scene("A", [q])\nq = Quiz("Bé \\"đoán\\"?", ["x", "y"], "z")`;
    const out = `${text}\n${quizAnswerFix(text, stubSchema, quizPlan('y "đẹp"'))}`;
    expect(validateProgram(out, stubSchema).ok).toBe(true);
    const q = findQuiz(out)!;
    expect(q.props.question).toBe('Bé "đoán"?');
    expect(q.props.choices).toEqual(["x", 'y "đẹp"']);
  });

  test("plan without quiz → no fix", () => {
    const text = `root = Scene("A", [q])\nq = Quiz("Hỏi?", ["a", "b"], "c")`;
    expect(quizAnswerFix(text, stubSchema, { ...plan, quiz: undefined })).toBe("");
  });

  test("unparseable text → no fix, no throw", () => {
    expect(quizAnswerFix("hello", stubSchema, quizPlan("3"))).toBe("");
  });
});

describe("retitleRoot", () => {
  test("redefines root Scene with the new title, keeping children refs", () => {
    const fx = stubFixtures.counting;
    const patch = retitleRoot(fx, stubSchema, "Vì sao trời mưa?");
    expect(patch).toBe(`root = Scene("Vì sao trời mưa?", [d, q])`);
    const out = `${fx}\n${patch}`;
    expect(validateProgram(out, stubSchema).ok).toBe(true);
    expect((parse(out).root as unknown as Node).props.title).toBe("Vì sao trời mưa?");
  });

  test("truncates to 40 chars, collapses whitespace, escapes quotes", () => {
    const long = 'Bé hỏi "vì sao"\nlá cây lại có màu xanh lá mà không phải màu đỏ?';
    const out = `${stubFixtures.counting}\n${retitleRoot(stubFixtures.counting, stubSchema, long)}`;
    expect(validateProgram(out, stubSchema).ok).toBe(true);
    const title = (parse(out).root as unknown as Node).props.title as string;
    expect([...title].length).toBeLessThanOrEqual(40);
    expect(title.startsWith('Bé hỏi "vì sao" lá cây')).toBe(true);
    expect(title).not.toContain("\n");
  });

  test("empty title or unparseable program → no patch", () => {
    expect(retitleRoot(stubFixtures.counting, stubSchema, "   ")).toBe("");
    expect(retitleRoot("garbage", stubSchema, "X")).toBe("");
  });
});
