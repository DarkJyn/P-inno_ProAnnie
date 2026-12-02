import { describe, expect, it } from "vitest";
import { createParser } from "@openuidev/react-lang";
import { edukitPrompt, examplesFor, PROMPT_EXAMPLE_KINDS, PROMPT_EXTRA_EXAMPLES } from "../src/prompt";
import { edukitJSONSchema } from "../src/library";
import { DIORAMA_FX, DIORAMA_PLACES, DIORAMA_TARGETS } from "../src/diorama/vocab";
import { edukitLibrary } from "../src/library";
import { edukitFixtures } from "../src/fixtures";

const NAMES = [
  "Scene", "CountingObjects", "NumberLine", "PartWhole", "EqualGroups", "FractionBar", "ProcessSteps",
  "Cycle", "LabeledScene", "Compare", "Timeline", "ClockFace", "ShapeSet", "Quiz", "Picture",
  "SyllableBuilder", "SortGroups", "MeasureBars", "PictureGraph", "FoodChain", "Diorama",
];

describe("edukitPrompt", () => {
  const prompt = edukitPrompt();

  it("library has exactly the 21 components with Scene as root", () => {
    expect(Object.keys(edukitLibrary.components).sort()).toEqual([...NAMES].sort());
    expect(edukitLibrary.root).toBe("Scene");
  });

  it("mentions all 21 components and root = Scene(", () => {
    for (const n of NAMES) expect(prompt).toContain(`${n}(`);
    expect(prompt).toContain("root = Scene(");
  });

  it("includes examples for at least 4 kinds and the picture keys", () => {
    expect(PROMPT_EXAMPLE_KINDS.length).toBeGreaterThanOrEqual(4);
    for (const k of PROMPT_EXAMPLE_KINDS) expect(prompt).toContain(examplesFor(k)[0]);
    expect(prompt).toContain("water-drop");
    expect(prompt).toMatch(/6 words/);
  });

  it("vẫn dạy cú pháp Cycle bằng một ví dụ riêng, và ví dụ đó hợp lệ", () => {
    expect(PROMPT_EXTRA_EXAMPLES.length).toBeGreaterThanOrEqual(1);
    const parser = createParser(edukitJSONSchema(), "Scene");
    for (const ex of PROMPT_EXTRA_EXAMPLES) {
      expect(prompt).toContain(ex);
      const r = parser.parse(ex);
      expect(r.meta.errors).toEqual([]);
      expect(r.meta.unresolved).toEqual([]);
    }
    expect(prompt).toContain("Cycle([");
  });

  it("liệt kê mọi địa hình và hiệu ứng của Diorama, và luật khi nào dùng", () => {
    for (const p of DIORAMA_PLACES) expect(prompt).toContain(`"${p}"`);
    for (const fx of Object.keys(DIORAMA_FX)) expect(prompt).toContain(`"${fx}"`);
    expect(prompt).toMatch(/use Diorama instead/i);
  });

  it("dạy câu đố chạm vào vật: liệt kê vật chạm được kèm tên tiếng Việt", () => {
    for (const [key, t] of Object.entries(DIORAMA_TARGETS)) {
      expect(prompt).toContain(`"${key}"`);
      expect(prompt).toContain(t.label);
    }
    expect(prompt).toMatch(/4th argument of Diorama/);
  });

  it("có ví dụ Diorama ngoài bờ biển (vườn, đồng cỏ) và vẫn có ví dụ ProcessSteps", () => {
    expect(prompt).toContain('Diorama("garden"');
    expect(prompt).toContain('Diorama("meadow"');
    expect(prompt).toContain("ProcessSteps([");
  });
});
