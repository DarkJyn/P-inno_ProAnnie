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
      expect.objectContaining({ id: "c1", name: TOOL_SHOW_VISUAL, response: expect.objectContaining({ output: { ok: true } }) }),
    ]);
  });

  it("plan sai → không phát showVisual, không throw, vẫn gửi toolResponse (lỗi)", () => {
    const s = setup();
    const bad = [
      { topic: "x", kind: "rocket", ageBand: "5-6", keyIdea: "y" },
      { kind: "cycle" },
      undefined,
      { ...validPlan, steps: [] },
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
    expect(decls.map((d) => d.name)).toEqual([TOOL_SHOW_VISUAL, TOOL_FOCUS_STEP]);
    expect(decls.every((d) => d.behavior === "NON_BLOCKING")).toBe(true);
  });
});
