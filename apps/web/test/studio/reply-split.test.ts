// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PLAN_MARK, cleanPlanJSON, createReplySplitter } from "@/server/replySplit";

function run(chunks: string[]) {
  const s = createReplySplitter();
  let text = "";
  for (const c of chunks) text += s.push(c);
  const end = s.end();
  return { text: text + end.text, planRaw: end.planRaw };
}

describe("createReplySplitter", () => {
  const full = `Chào bé!\n1. Một\n2. Hai\n${PLAN_MARK}\n{"a":1}`;

  it("tách chữ và JSON dù dấu hiệu bị cắt ở bất kỳ vị trí nào", () => {
    for (let cut = 1; cut < full.length; cut++) {
      const r = run([full.slice(0, cut), full.slice(cut)]);
      expect(r.text).toBe("Chào bé!\n1. Một\n2. Hai\n");
      expect(r.planRaw.trim()).toBe('{"a":1}');
    }
  });

  it("từng ký tự một vẫn đúng", () => {
    const r = run([...full]);
    expect(r.text).toBe("Chào bé!\n1. Một\n2. Hai\n");
    expect(r.planRaw.trim()).toBe('{"a":1}');
  });

  it("không có dấu hiệu → toàn bộ là chữ, không mất ký tự giống đầu dấu hiệu", () => {
    const r = run(["Hai <<", "<nhé <<<PLA"]);
    expect(r.text).toBe("Hai <<<nhé <<<PLA");
    expect(r.planRaw).toBe("");
  });

  it("chữ ra ngay, chỉ giữ lại đuôi có thể là đầu dấu hiệu", () => {
    const s = createReplySplitter();
    expect(s.push("Xin chào <<")).toBe("Xin chào ");
    expect(s.push("<PLAN>>>{}")).toBe("");
  });
});

describe("cleanPlanJSON", () => {
  it("bỏ code fence và khoảng trắng", () => {
    expect(cleanPlanJSON('\n```json\n{"x":1}\n```\n')).toBe('{"x":1}');
    expect(cleanPlanJSON("  null ")).toBe("null");
  });
});
