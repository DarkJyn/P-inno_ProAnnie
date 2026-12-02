import { describe, expect, it } from "vitest";
import { createParser, type ElementNode } from "@openuidev/react-lang";
import { VISUAL_KINDS } from "@proannie/contracts";
import { edukitFixtures } from "../src/fixtures";
import { edukitJSONSchema } from "../src/library";
import { DIORAMA_KINDS, KIND_TO_COMPONENT } from "../src/prompt";
import { DIORAMA_TARGETS } from "../src/diorama/vocab";
import { expandQuiz } from "../src/diorama/compact";

/** Câu đố nằm trong chính Diorama (bé chạm vào vật trong cảnh) thay cho component Quiz. */
const tapQuiz = (main: ElementNode) => (main.typeName === "Diorama" ? (expandQuiz(main.props.quiz) ?? undefined) : undefined);

const parser = createParser(edukitJSONSchema(), "Scene");

function collectTexts(node: unknown, out: { key: string; text: string }[] = [], comp = ""): typeof out {
  if (Array.isArray(node)) node.forEach((n) => collectTexts(n, out, comp));
  else if (node && typeof node === "object") {
    const el = node as ElementNode;
    if (el.type === "element") collectTexts(el.props, out, el.typeName);
    else
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        if (typeof v === "string" && ["label", "title", "question"].includes(k)) out.push({ key: `${comp}.${k}`, text: v });
        else collectTexts(v, out, comp);
      }
  }
  return out;
}

describe("edukitFixtures", () => {
  it("fixture cycle là sa bàn mưa", () => {
    const main = (parser.parse(edukitFixtures.cycle).root!.props.children as ElementNode[])[0];
    expect(main.typeName).toBe("Diorama");
    expect(main.props.place).toBe("coast");
    expect(main.props.steps as unknown[]).toHaveLength(4);
    expect(main.props.loop).toBe(true);
    expect(main.props.quiz).toEqual({ question: "Mây được tạo từ gì?", answer: "steam" });
    for (const s of main.props.steps as { label?: string }[]) expect(s.label).toBeTruthy();
  });

  it("has exactly one fixture per VisualKind", () => {
    expect(Object.keys(edukitFixtures).sort()).toEqual([...VISUAL_KINDS].sort());
  });

  it("fixture process_steps là sa bàn vườn: hạt lớn thành cây, câu đố chạm vào rễ", () => {
    const main = (parser.parse(edukitFixtures.process_steps).root!.props.children as ElementNode[])[0];
    expect(main.typeName).toBe("Diorama");
    expect(main.props.place).toBe("garden");
    expect(main.props.steps as unknown[]).toHaveLength(4);
    expect(main.props.quiz).toEqual({ question: "Bộ phận nào hút nước?", answer: "root" });
    for (const s of main.props.steps as { label?: string }[]) expect(s.label).toBeTruthy();
  });

  for (const kind of VISUAL_KINDS) {
    it(`${kind} parses with zero errors`, () => {
      const src = edukitFixtures[kind];
      expect(src.split("\n")[0]).toMatch(/^root = Scene\(/);
      const r = parser.parse(src);
      expect(r.meta.errors).toEqual([]);
      expect(r.meta.unresolved).toEqual([]);
      expect(r.meta.orphaned).toEqual([]);
      expect(r.root).not.toBeNull();
      expect(r.root!.typeName).toBe("Scene");
      const children = r.root!.props.children as ElementNode[];
      const allowed = [KIND_TO_COMPONENT[kind], ...((DIORAMA_KINDS as readonly string[]).includes(kind) ? ["Diorama"] : [])];
      expect(allowed).toContain(children[0].typeName);
      if (!tapQuiz(children[0])) expect(children[children.length - 1].typeName).toBe("Quiz");
    });

    it(`${kind} keeps text short and the quiz answer among the choices`, () => {
      const r = parser.parse(edukitFixtures[kind]);
      for (const { key, text } of collectTexts(r.root)) {
        const words = text.trim().split(/\s+/).length;
        expect(words, `${key}: "${text}"`).toBeLessThanOrEqual(key.endsWith("question") ? 10 : 6);
      }
      const children = r.root!.props.children as ElementNode[];
      const tap = tapQuiz(children[0]);
      if (tap) {
        expect(Object.keys(DIORAMA_TARGETS)).toContain(tap.answer);
        expect(children.some((c) => c.typeName === "Quiz")).toBe(false);
        return;
      }
      const quiz = children.at(-1)!;
      const labels = (quiz.props.choices as (string | { label: string })[]).map((c) => (typeof c === "string" ? c : c.label));
      expect(labels.filter((l) => l === quiz.props.answer)).toHaveLength(1);
    });
  }
});
