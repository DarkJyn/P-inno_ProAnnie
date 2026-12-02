import { describe, expect, it } from "vitest";
import { createParser } from "@openuidev/react-lang";
import { VISUAL_KINDS } from "@proannie/contracts";
import { edukitPrompt, examplesFor } from "../src/prompt";
import { DIORAMA_KINDS, KIND_COMPONENTS, KIND_TO_COMPONENT } from "../src/kinds";
import { edukitJSONSchema, edukitLibraryFor } from "../src/library";
import { edukitFixtures } from "../src/fixtures";
import { DIORAMA_FX, DIORAMA_PLACES, DIORAMA_TARGETS } from "../src/diorama/vocab";

const isDio = (k: string) => (DIORAMA_KINDS as readonly string[]).includes(k);

describe("KIND_COMPONENTS", () => {
  it("mỗi kind có component chính; process_steps và cycle thêm Diorama", () => {
    for (const k of VISUAL_KINDS) {
      expect(KIND_COMPONENTS[k][0]).toBe(KIND_TO_COMPONENT[k]);
      expect(KIND_COMPONENTS[k].includes("Diorama")).toBe(isDio(k));
    }
  });
});

describe.each(VISUAL_KINDS)("prompt và schema của kind %s", (kind) => {
  const prompt = edukitPrompt(kind);
  const schema = edukitJSONSchema(kind);
  const allowed = ["Scene", ...KIND_COMPONENTS[kind], "Quiz", "Picture"];

  it("thư viện con chỉ có Scene, component của kind, Quiz và Picture", () => {
    expect(Object.keys(edukitLibraryFor(kind).components).sort()).toEqual([...allowed].sort());
    expect(Object.keys((schema as { $defs: object }).$defs).sort()).toEqual([...allowed].sort());
  });

  it("prompt chỉ nhắc component của kind này", () => {
    for (const other of new Set(Object.values(KIND_TO_COMPONENT).concat("Diorama"))) {
      if (allowed.includes(other)) expect(prompt, other).toContain(`${other}(`);
      else expect(prompt, other).not.toContain(`${other}(`);
    }
    expect(prompt).toContain("root = Scene(");
    expect(prompt).toContain("water-drop");
  });

  it("ví dụ của kind nằm trong prompt và hợp lệ với schema của kind", () => {
    const parser = createParser(schema as never, "Scene");
    const examples = examplesFor(kind);
    if (!isDio(kind)) expect(examples[0]).toBe(edukitFixtures[kind]);
    for (const ex of examples) {
      expect(prompt).toContain(ex);
      const r = parser.parse(ex);
      expect(r.meta.errors).toEqual([]);
      expect(r.meta.unresolved).toEqual([]);
      expect(r.root?.typeName).toBe("Scene");
    }
  });

  it("từ vựng Diorama chỉ có ở kind hiện tượng", () => {
    if (isDio(kind)) {
      for (const p of DIORAMA_PLACES) expect(prompt).toContain(`"${p}"`);
      for (const fx of Object.keys(DIORAMA_FX)) expect(prompt).toContain(`"${fx}"`);
      for (const [key, t] of Object.entries(DIORAMA_TARGETS)) {
        expect(prompt).toContain(`"${key}"`);
        expect(prompt).toContain(t.label);
      }
      expect(prompt).toMatch(/use Diorama instead/i);
      // mỗi khóa hiệu ứng chỉ được giải thích MỘT lần (không lặp ở mô tả props)
      expect(prompt.split('"evaporate" =').length - 1).toBe(1);
    } else {
      expect(prompt).not.toContain("evaporate");
      expect(prompt).not.toMatch(/Diorama/);
    }
  });

  it("gọn hơn prompt chung", () => {
    expect(prompt.length).toBeLessThan(isDio(kind) ? 13500 : 9000);
  });
});

describe("schema theo kind bắt component dùng nhầm", () => {
  const parse = (kind: (typeof VISUAL_KINDS)[number], src: string) => createParser(edukitJSONSchema(kind) as never, "Scene").parse(src);

  it("fixture counting không hợp lệ với schema cycle; Diorama không hợp lệ với schema counting", () => {
    const a = parse("cycle", edukitFixtures.counting);
    expect(a.meta.errors.length + a.meta.unresolved.length).toBeGreaterThan(0);
    const b = parse("counting", examplesFor("cycle")[0]!);
    expect(b.meta.errors.length + b.meta.unresolved.length).toBeGreaterThan(0);
  });
});

describe("ví dụ Diorama trong prompt ở dạng rút gọn", () => {
  it("không còn nhãn hay hình viết tay trong ví dụ Diorama", () => {
    for (const kind of DIORAMA_KINDS) {
      const dio = examplesFor(kind).filter((e) => e.includes("Diorama("));
      expect(dio.length).toBeGreaterThanOrEqual(2);
      for (const ex of dio) expect(ex.split("\n").find((l) => l.includes("Diorama("))).not.toMatch(/label:|picture:|question:/);
    }
    expect(examplesFor("cycle").join("\n")).toContain('"swim"');
    expect(examplesFor("cycle")[0]!.length).toBeLessThan(170);
  });
});
