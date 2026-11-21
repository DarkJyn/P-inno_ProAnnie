// @vitest-environment node
import { describe, expect, it } from "vitest";
import { VISUAL_KINDS, type VisualPlan } from "@proannie/contracts";
import { validateProgram } from "@proannie/illustrator";
import { ILLUSTRATOR_SCHEMA } from "@/stage/illustratorAssets.generated";
import { mockProgram, mockReplyText } from "@/server/studioMock";
import { matchMockAnswer } from "@/voice/mockScript";
import { SUGGESTION_GROUPS } from "@/studio/suggestions";

const plan = (over: Partial<VisualPlan>): VisualPlan => ({ topic: "Chủ đề", ageBand: "5-6", kind: "counting", keyIdea: "Ý chính", ...over });

describe("mockProgram", () => {
  it("mọi dạng hình đều ra chương trình OpenUI Lang hợp lệ, tiêu đề theo chủ đề", () => {
    for (const kind of VISUAL_KINDS) {
      const text = mockProgram(plan({ kind, topic: "Hỏi thử" }));
      expect(validateProgram(text, ILLUSTRATOR_SCHEMA), kind).toEqual({ ok: true, errors: [] });
      expect(text.split("\n")[0], kind).toContain('"Hỏi thử"');
      expect(text.match(/^root = /gm), `${kind} chỉ một root`).toHaveLength(1);
    }
  });

  it("phép cộng: số liệu trong hình lấy từ plan.data, đáp án quiz nằm trong lựa chọn", () => {
    const answer = matchMockAnswer("3 cộng 4 bằng mấy?");
    const text = mockProgram(answer.plan!);
    expect(validateProgram(text, ILLUSTRATOR_SCHEMA).ok).toBe(true);
    expect(text).toContain("CountingObjects(\"apple\", [3, 4]");
    expect(text).toContain('["6", "7", "8"], "7"');
  });

  it("phép trừ: tia số lùi b bước từ a", () => {
    const text = mockProgram(matchMockAnswer("9 trừ 4 bằng mấy?").plan!);
    expect(validateProgram(text, ILLUSTRATOR_SCHEMA).ok).toBe(true);
    expect(text).toContain("NumberLine(0, 10, 9, -4");
    expect(text).toContain('"5"');
  });

  it("chia đều: dùng chế độ divide, không phải bảng nhân 3 đĩa", () => {
    const text = mockProgram(matchMockAnswer("Chia đều 6 cái kẹo cho 2 bạn").plan!);
    expect(validateProgram(text, ILLUSTRATOR_SCHEMA).ok).toBe(true);
    expect(text).toContain('EqualGroups(2, 3, "candy", "divide"');
  });

  it("data lạ/ngoài phạm vi → rơi về fixture hợp lệ, không throw", () => {
    const text = mockProgram(plan({ kind: "counting", data: { a: 99, b: -1, op: "+" } }));
    expect(validateProgram(text, ILLUSTRATOR_SCHEMA).ok).toBe(true);
  });
});

describe("gợi ý của Studio", () => {
  it("mọi câu gợi ý đều có kịch bản (plan + chương trình hợp lệ + lời giải khớp số bước)", () => {
    for (const g of SUGGESTION_GROUPS) {
      for (const s of g.items) {
        const a = matchMockAnswer(s.q);
        expect(a.plan, s.q).not.toBeNull();
        expect(validateProgram(mockProgram(a.plan!), ILLUSTRATOR_SCHEMA).ok, s.q).toBe(true);
        expect(a.stepLines.length, s.q).toBe(a.plan!.steps?.length ?? 0);
        expect(mockReplyText(a), s.q).toContain(a.intro);
      }
    }
  });
});
