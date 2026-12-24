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
    const speak = vi.fn((_: string, hooks?: { onEnd?: () => void }) => void setTimeout(() => hooks?.onEnd?.(), 50));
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

  it("giọng máy đọc chậm hơn đồng hồ → câu sau chờ câu trước, không câu nào bị cắt, chưa tới lượt bé khi Annie còn nói", async () => {
    const log: string[] = [];
    const speak = (text: string, hooks?: { onEnd?: () => void }) => {
      log.push(`> ${text}`);
      setTimeout(() => {
        log.push(`< ${text}`);
        hooks?.onEnd?.();
      }, 3000);
    };
    const s = new MockLiveSession({ speech: { speak, cancel: vi.fn() }, thinkMs: 100, stepMs: 300 });
    s.on("state", (st) => log.push(st));
    await s.start();
    s.sendText("Vì sao trời mưa?");
    await vi.advanceTimersByTimeAsync(60_000);
    const lines = log.filter((l) => /^[<>]/.test(l));
    expect(lines.length).toBeGreaterThan(8);
    for (let i = 0; i < lines.length; i += 2) expect(lines[i + 1]).toBe(lines[i]!.replace(">", "<"));
    expect(log.at(-1)).toBe("listening");
  });

  it.each(MOCK_SAMPLE_QUESTIONS)("%s → có câu đệm trước câu đố", async (q) => {
    const said: string[] = [];
    const s = new MockLiveSession({ speech: { speak: (t, h) => (said.push(t), void setTimeout(() => h?.onEnd?.(), 50)), cancel: vi.fn() }, thinkMs: 10, stepMs: 100 });
    await s.start();
    s.sendText(q);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(said.at(-1)).toMatch(/^[^.!]*\?$/);
    expect(said.at(-2)).toMatch(/đố.*!$/);
  });

  it("câu bị cắt có báo xong muộn cũng không kéo lượt cũ chạy tiếp; trình duyệt quên báo xong thì vẫn đi tiếp", async () => {
    const ends: Array<() => void> = [];
    const spoken: string[] = [];
    const s = new MockLiveSession({ speech: { speak: (t, h) => (spoken.push(t), void ends.push(() => h?.onEnd?.())), cancel: vi.fn() }, thinkMs: 10, stepMs: 100 });
    const states: VoiceState[] = [];
    s.on("state", (st) => states.push(st));
    await s.start();
    s.sendText("Vì sao trời mưa?");
    vi.advanceTimersByTime(500);
    s.interrupt();
    ends.forEach((f) => f());
    vi.advanceTimersByTime(500);
    expect(spoken).toHaveLength(1);
    s.sendText("3 cộng 2");
    vi.advanceTimersByTime(120_000);
    expect(states.at(-1)).toBe("listening");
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
