// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { visualPlanSchema } from "@proannie/contracts";
import { MockLiveSession } from "@/voice/mockSession";
import { MOCK_SAMPLE_QUESTIONS, matchMockAnswer } from "@/voice/mockScript";
import type { VoiceState } from "@/voice/types";

describe("MockLiveSession", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('"Vì sao trời mưa?" → showVisual kind cycle, rồi focusStep 1..n, về listening', async () => {
    const speak = vi.fn();
    const s = new MockLiveSession({ speech: { speak, cancel: vi.fn() }, thinkMs: 100, stepMs: 300 });
    const states: VoiceState[] = [];
    const plans: unknown[] = [];
    const steps: number[] = [];
    s.on("state", (st) => states.push(st));
    s.on("showVisual", (p) => plans.push(p));
    s.on("focusStep", (n) => steps.push(n));
    await s.start();
    s.sendText("Vì sao trời mưa?");
    expect(states.at(-1)).toBe("thinking");
    vi.advanceTimersByTime(100);
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({ kind: "cycle" });
    expect(visualPlanSchema.safeParse(plans[0]).success).toBe(true);
    vi.advanceTimersByTime(10_000);
    expect(steps).toEqual([1, 2, 3, 4]);
    expect(speak).toHaveBeenCalled();
    expect(states).toEqual(["connecting", "listening", "thinking", "speaking", "listening"]);
  });

  it("bảng câu mẫu: kind đúng và mọi plan hợp lệ theo schema", () => {
    const kinds: Record<string, string> = {
      "Vì sao trời mưa?": "cycle",
      "vi sao troi mua": "cycle",
      "3 cộng 2 bằng mấy?": "counting",
      "ba cộng hai": "counting",
      "5 trừ 2 bằng mấy?": "number_line",
      "Con ếch lớn lên thế nào?": "cycle",
      "Cây lớn lên như thế nào?": "process_steps",
      "Xem đồng hồ thế nào?": "clock",
      "Hình tam giác có mấy cạnh?": "shapes",
      "Một nửa là gì?": "fraction",
      "Chia đều 6 cái kẹo cho 2 bạn": "equal_groups",
      "Số nào lớn hơn, 5 hay 3?": "compare",
      "Ghép b với a thành tiếng gì?": "phonics",
      "Con vật sống ở đâu?": "sorting",
      "Vật nào dài nhất?": "measure",
      "Quả nào nhiều nhất?": "pictograph",
      "Con thỏ ăn gì?": "food_chain",
    };
    for (const [q, kind] of Object.entries(kinds)) expect(matchMockAnswer(q).plan?.kind, q).toBe(kind);
    for (const q of MOCK_SAMPLE_QUESTIONS) {
      const a = matchMockAnswer(q);
      expect(a.plan, q).not.toBeNull();
      expect(visualPlanSchema.safeParse(a.plan).success, q).toBe(true);
      expect(a.stepLines.length, q).toBe(a.plan!.steps?.length ?? 0);
    }
    expect(matchMockAnswer("xin chào Annie").plan).toBeNull();
  });

  it("tin nhắn quiz → khen, không phát hình; câu hỏi chen ngang → interrupted", async () => {
    const s = new MockLiveSession({ speech: null, thinkMs: 10, stepMs: 100 });
    const plans: unknown[] = [];
    const annie: string[] = [];
    const interrupted = vi.fn();
    s.on("showVisual", (p) => plans.push(p));
    s.on("transcript", (t) => t.role === "annie" && annie.push(t.text));
    s.on("interrupted", interrupted);
    await s.start();
    s.sendText("[Bé chọn: Hơi nước — đúng]");
    vi.advanceTimersByTime(20);
    expect(plans).toHaveLength(0);
    expect(annie.at(-1)).toMatch(/Đúng rồi/);
    s.sendText("3 cộng 2");
    expect(interrupted).toHaveBeenCalledTimes(1);
    s.stop();
  });
});
