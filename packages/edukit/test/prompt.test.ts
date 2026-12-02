import { describe, expect, it } from "vitest";
import { edukitPrompt, PROMPT_EXAMPLE_KINDS } from "../src/prompt";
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
    for (const k of PROMPT_EXAMPLE_KINDS) expect(prompt).toContain(edukitFixtures[k]);
    expect(prompt).toContain("water-drop");
    expect(prompt).toMatch(/6 words/);
  });
});
