import { describe, expect, it, vi } from "vitest";
import { TOOL_FOCUS_STEP, TOOL_SHOW_VISUAL } from "@proannie/contracts";
import { handleToolCall, type FunctionResponseOut } from "@/voice/toolCalls";
import { annieFunctionDeclarations } from "@/voice/config";

const validPlan = {
  topic: "Vì sao trời mưa?",
  ageBand: "5-6",
  kind: "cycle",
  keyIdea: "Nước bay lên thành mây rồi rơi xuống.",
  steps: ["Nắng", "Bay hơi", "Mây", "Mưa"],
};

function setup() {
  const showVisual = vi.fn();
  const focusStep = vi.fn();
  const sent: FunctionResponseOut[][] = [];
  const send = vi.fn((r: FunctionResponseOut[]) => sent.push(r));
  return { showVisual, focusStep, send, sent, handlers: { showVisual, focusStep } };
}

describe("handleToolCall", () => {
  it("plan hợp lệ → phát showVisual và trả toolResponse ok", () => {
    const s = setup();
    handleToolCall({ functionCalls: [{ id: "c1", name: TOOL_SHOW_VISUAL, args: validPlan }] }, s.handlers, s.send);
    expect(s.showVisual).toHaveBeenCalledTimes(1);
    expect(s.showVisual.mock.calls[0]![0]).toMatchObject({ kind: "cycle", topic: "Vì sao trời mưa?" });
    expect(s.send).toHaveBeenCalledTimes(1);
    expect(s.sent[0]).toEqual([
      expect.objectContaining({ id: "c1", name: TOOL_SHOW_VISUAL, response: expect.objectContaining({ output: expect.objectContaining({ ok: true }) }) }),
    ]);
  });

  it("plan sai → không phát showVisual, không throw, vẫn gửi toolResponse (lỗi)", () => {
    const s = setup();
    const bad = [
      { topic: "x", kind: "rocket", ageBand: "5-6", keyIdea: "y" },
      { kind: "cycle" },
      undefined,
      { ...validPlan, keyIdea: "" },
    ];
    bad.forEach((args, i) => {
      expect(() =>
        handleToolCall({ functionCalls: [{ id: `b${i}`, name: TOOL_SHOW_VISUAL, args: args as never }] }, s.handlers, s.send),
      ).not.toThrow();
    });
    expect(s.showVisual).not.toHaveBeenCalled();
    expect(s.send).toHaveBeenCalledTimes(bad.length);
    for (const [i, r] of s.sent.entries()) {
      expect(r[0]).toMatchObject({ id: `b${i}`, name: TOOL_SHOW_VISUAL });
      expect(r[0]!.response.error).toBeTypeOf("string");
    }
  });

  it("focus_step → phát focusStep (chấp nhận số dạng chuỗi), step sai bị bỏ qua", () => {
    const s = setup();
    handleToolCall(
      {
        functionCalls: [
          { id: "f1", name: TOOL_FOCUS_STEP, args: { step: 2 } },
          { id: "f2", name: TOOL_FOCUS_STEP, args: { step: "3" } },
          { id: "f3", name: TOOL_FOCUS_STEP, args: { step: 0 } },
        ],
      },
      s.handlers,
      s.send,
    );
    expect(s.focusStep.mock.calls.map((c) => c[0])).toEqual([2, 3]);
    expect(s.sent[0]!.map((r) => r.id)).toEqual(["f1", "f2", "f3"]);
  });

  it("gửi toolResponse trước khi phát sự kiện; listener ném lỗi không làm hỏng", () => {
    const order: string[] = [];
    handleToolCall(
      {
        functionCalls: [
          { id: "c1", name: TOOL_SHOW_VISUAL, args: validPlan },
          { id: "c2", name: "unknown_tool", args: {} },
        ],
      },
      {
        showVisual: () => {
          order.push("emit");
          throw new Error("boom");
        },
        focusStep: () => {},
      },
      (r) => {
        order.push(`send:${r.length}`);
      },
    );
    expect(order).toEqual(["send:2", "emit"]);
  });

  it("khai báo tool dùng NON_BLOCKING", () => {
    const decls = annieFunctionDeclarations();
    expect(decls.map((d) => d.name)).toEqual([TOOL_SHOW_VISUAL]); // nhịp từng bước do story.ts cầm
    expect(decls.every((d) => d.behavior === "NON_BLOCKING")).toBe(true);
  });
});

describe("show_visual: chuẩn hoá args trước khi validate (#7)", () => {
  function shown(args: Record<string, unknown>) {
    const s = setup();
    expect(() => handleToolCall({ functionCalls: [{ id: "n", name: TOOL_SHOW_VISUAL, args }] }, s.handlers, s.send)).not.toThrow();
    return { plan: s.showVisual.mock.calls[0]?.[0], sent: s.sent[0]?.[0] };
  }

  it("steps: trim, bỏ bước rỗng/không phải chuỗi, cắt còn 5", () => {
    const { plan } = shown({ ...validPlan, steps: [" Nắng ", "", "  ", 3, "Bay hơi", "Mây", "Mưa", "Sông", "Biển"] });
    expect(plan?.steps).toEqual(["Nắng", "Bay hơi", "Mây", "Mưa", "Sông"]);
  });

  it("steps toàn rỗng → bỏ steps, plan vẫn hiện", () => {
    const { plan } = shown({ ...validPlan, steps: ["", " "] });
    expect(plan).toBeDefined();
    expect(plan?.steps).toBeUndefined();
  });

  it("quiz sai → bỏ quiz, plan vẫn hiện", () => {
    expect(shown({ ...validPlan, quiz: { question: "Mấy?", kind: "riddle", answer: "5" } }).plan?.quiz).toBeUndefined();
    expect(shown({ ...validPlan, quiz: "đố bé" }).plan?.quiz).toBeUndefined();
    const ok = shown({ ...validPlan, quiz: { question: " Mấy quả? ", kind: "count", answer: " 5 " } }).plan;
    expect(ok?.quiz).toEqual({ question: "Mấy quả?", kind: "count", answer: "5" });
  });

  it("data không phải object → bỏ data", () => {
    for (const data of ["3+2", [1, 2], 7]) {
      const { plan } = shown({ ...validPlan, data });
      expect(plan).toBeDefined();
      expect(plan?.data).toBeUndefined();
    }
    expect(shown({ ...validPlan, data: { a: 3 } }).plan?.data).toEqual({ a: 3 });
  });

  it("ageBand thiếu/sai → '5-6'; 'Lớp 1' → lop1", () => {
    const { ageBand: _a, ...noAge } = validPlan;
    expect(shown(noAge).plan?.ageBand).toBe("5-6");
    expect(shown({ ...validPlan, ageBand: "teen" }).plan?.ageBand).toBe("5-6");
    expect(shown({ ...validPlan, ageBand: "Lớp 1" }).plan?.ageBand).toBe("lop1");
    expect(shown({ ...validPlan, ageBand: "lop2" }).plan?.ageBand).toBe("lop2");
  });

  it("kind: hoa/thường, gạch nối/khoảng trắng → dạng chuẩn", () => {
    expect(shown({ ...validPlan, kind: "Number-Line" }).plan?.kind).toBe("number_line");
    expect(shown({ ...validPlan, kind: " process steps " }).plan?.kind).toBe("process_steps");
  });

  it("topic/keyIdea bị trim; vẫn lỗi (không throw) khi thiếu topic hoặc kind lạ", () => {
    expect(shown({ ...validPlan, topic: "  Mưa  " }).plan?.topic).toBe("Mưa");
    const r1 = shown({ ...validPlan, topic: "   " });
    expect(r1.plan).toBeUndefined();
    expect(r1.sent?.response.error).toBeTypeOf("string");
    expect(shown({ ...validPlan, kind: "rocket" }).plan).toBeUndefined();
  });
});

describe("tool response scheduling (regression: Annie im lặng)", () => {
  // gemini-3.8-live gọi tool rồi kết thúc lượt; nếu response là SILENT model không bao giờ nói tiếp.
  // Đã kiểm chứng với API thật 2026-11-21: SILENT → 0 audio, WHEN_IDLE → Annie nói đầy đủ.
  it("mọi response (ok, lỗi, tool lạ) dùng WHEN_IDLE để model tiếp tục nói", () => {
    const s = setup();
    handleToolCall(
      {
        functionCalls: [
          { id: "a", name: TOOL_SHOW_VISUAL, args: validPlan },
          { id: "b", name: TOOL_SHOW_VISUAL, args: { topic: "" } },
          { id: "c", name: TOOL_FOCUS_STEP, args: { step: 2 } },
          { id: "d", name: TOOL_FOCUS_STEP, args: { step: 0 } },
          { id: "e", name: "unknown_tool", args: {} },
        ],
      },
      s.handlers,
      s.send,
    );
    const all = s.sent.flat();
    expect(all).toHaveLength(5);
    for (const r of all) {
      expect(r.scheduling).toBe("WHEN_IDLE");
      expect(r.response.scheduling).toBe("WHEN_IDLE");
    }
  });
});

describe("show_visual: things và quiz.choices", () => {
  function shown(args: Record<string, unknown>) {
    const s = setup();
    handleToolCall({ functionCalls: [{ id: "t", name: TOOL_SHOW_VISUAL, args }] }, s.handlers, s.send);
    return s.showVisual.mock.calls[0]?.[0];
  }
  const quiz = { question: "Mấy quả?", kind: "count", answer: "5" };

  it("giữ lại, trim, bỏ phần rỗng, cắt cho vừa", () => {
    const plan = shown({ ...validPlan, things: [" quả táo ", "", 3, "a", "b", "c", "d", "e"], quiz: { ...quiz, choices: [4, " 5 ", "6", "7"] } });
    expect(plan?.things).toEqual(["quả táo", "a", "b", "c", "d"]);
    expect(plan?.quiz?.choices).toEqual(["4", "5", "6"]);
  });

  it("trường hỏng thì bỏ riêng trường đó", () => {
    const plan = shown({ ...validPlan, things: "quả táo", quiz: { ...quiz, choices: { a: 1 } } });
    expect(plan).toBeDefined();
    expect(plan?.things).toBeUndefined();
    expect(plan?.quiz).toEqual(quiz);
  });
});
