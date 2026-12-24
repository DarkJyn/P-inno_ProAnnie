// @vitest-environment node
/**
 * Hội thoại THEO LƯỢT (không tự nhận diện giọng nói):
 * - VAD tự động của Gemini tắt; lượt của bé mở/đóng bằng activityStart/activityEnd khi bé bấm mic.
 * - Ngoài lượt của bé, khung mic KHÔNG được gửi → tiếng ồn / tiếng vọng không thể ngắt lời Annie.
 * Đã kiểm chứng với API thật 2026-11-21: audio không có activityStart bị bỏ qua; ồn khi Annie nói không ngắt.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildLiveConnectConfig, CHILD_NO_SPEECH_MS, CHILD_TURN_MAX_MS } from "@/voice/config";
import { LiveVoiceSession } from "@/voice/liveSession";

function connected(open = true) {
  const s = new LiveVoiceSession(null);
  const sendRealtimeInput = vi.fn();
  const internals = s as unknown as {
    session: unknown;
    open: boolean;
    signal(x: string): void;
    onMic(pcm: Int16Array): void;
    onMessage(m: unknown): void;
    playback: unknown;
    flushPendingTurn(): void;
    stopped: boolean;
  };
  internals.session = { sendRealtimeInput, close: vi.fn() };
  internals.open = open;
  internals.stopped = false; // như sau start()
  const clear = vi.fn();
  internals.playback = { clear, enqueue: vi.fn(), interrupt: vi.fn() };
  internals.signal("start");
  if (open) internals.signal("connected");
  const states: string[] = [];
  const turns: boolean[] = [];
  let interrupted = 0;
  s.on("state", (x) => states.push(x));
  s.on("childTurn", (x) => turns.push(x));
  s.on("interrupted", () => interrupted++);
  const kinds = () =>
    sendRealtimeInput.mock.calls.map((c) => (c[0].audio ? "audio" : c[0].activityStart ? "start" : c[0].activityEnd ? "end" : Object.keys(c[0])[0]));
  return { s, internals, sendRealtimeInput, clear, states, turns, kinds, interrupted: () => interrupted };
}

const frame = () => new Int16Array(320);

afterEach(() => vi.useRealTimers());

describe("cấu hình", () => {
  it("tắt VAD tự động của Gemini (lượt do bé bấm mic quyết định)", () => {
    const cfg = buildLiveConnectConfig({}) as { realtimeInputConfig?: { automaticActivityDetection?: { disabled?: boolean } } };
    expect(cfg.realtimeInputConfig?.automaticActivityDetection?.disabled).toBe(true);
  });
});

describe("lượt của bé", () => {
  it("chưa bấm mic → không gửi audio", () => {
    const t = connected();
    t.internals.onMic(frame());
    expect(t.kinds()).toEqual([]);
  });

  it("bấm → activityStart + audio; bấm lần nữa → activityEnd, Annie nghĩ, ngừng gửi audio", () => {
    const t = connected();
    t.s.beginChildTurn();
    t.internals.onMic(frame());
    t.internals.onMic(frame());
    t.s.endChildTurn();
    t.internals.onMic(frame());
    expect(t.kinds()).toEqual(["start", "audio", "audio", "end"]);
    expect(t.turns).toEqual([true, false]);
    expect(t.states.at(-1)).toBe("thinking");
  });

  it("endChildTurn khi chưa mở lượt → không làm gì", () => {
    const t = connected();
    t.s.endChildTurn();
    expect(t.kinds()).toEqual([]);
    expect(t.turns).toEqual([]);
  });

  it("transcript của bé tới trong lúc bé còn nói → vẫn là lượt của bé (không nhảy sang 'thinking')", () => {
    const t = connected();
    t.s.beginChildTurn();
    t.internals.onMessage({ serverContent: { inputTranscription: { text: "Vì sao" } } });
    expect(t.states).not.toContain("thinking");
    t.s.endChildTurn();
    expect(t.states.at(-1)).toBe("thinking");
  });

  it(`tự gửi sau ${CHILD_TURN_MAX_MS} ms nếu bé quên bấm`, () => {
    vi.useFakeTimers();
    const t = connected();
    t.s.beginChildTurn();
    vi.advanceTimersByTime(CHILD_TURN_MAX_MS + 10);
    expect(t.kinds()).toEqual(["start", "end"]);
    expect(t.turns).toEqual([true, false]);
  });
});

describe("Annie đang nói", () => {
  it("tiếng ồn ở mic không được gửi, không ngắt lời Annie", () => {
    const t = connected();
    t.internals.signal("audioStart");
    t.internals.onMic(frame());
    t.internals.onMic(frame());
    expect(t.kinds()).toEqual([]);
    expect(t.interrupted()).toBe(0);
    expect(t.states.at(-1)).toBe("speaking");
  });

  it("bé bấm mic khi Annie đang nói → Annie im ngay, mở lượt của bé", () => {
    const t = connected();
    t.internals.signal("audioStart");
    t.s.beginChildTurn();
    expect(t.clear).toHaveBeenCalled();
    expect(t.interrupted()).toBe(1);
    expect(t.kinds()).toEqual(["start"]);
    expect(t.turns).toEqual([true]);
  });
});

describe("bấm mic trước khi kết nối xong", () => {
  it("giữ lời bé, gửi đúng thứ tự start → audio → end khi vừa kết nối", () => {
    const t = connected(false);
    t.s.beginChildTurn();
    t.internals.onMic(frame());
    t.internals.onMic(frame());
    t.s.endChildTurn();
    expect(t.kinds()).toEqual([]);
    t.internals.open = true;
    t.internals.flushPendingTurn();
    expect(t.kinds()).toEqual(["start", "audio", "audio", "end"]);
  });
});

describe("tự gửi khi bé im lặng một chút", () => {
  const speech = () => {
    const f = new Int16Array(320);
    for (let i = 0; i < 320; i++) f[i] = Math.round(6000 * Math.sin((2 * Math.PI * 220 * i) / 16000));
    return f;
  };
  const quiet = () => new Int16Array(320);

  it("nói rồi im ~1 s → tự activityEnd (không cần bấm lần hai)", () => {
    const t = connected();
    t.s.beginChildTurn();
    for (let i = 0; i < 40; i++) t.internals.onMic(speech());
    for (let i = 0; i < 60; i++) t.internals.onMic(quiet());
    expect(t.kinds().at(-1)).toBe("end");
    expect(t.turns).toEqual([true, false]);
    expect(t.states.at(-1)).toBe("thinking");
  });

  it(`bấm mà không nói gì → tự kết thúc sau ${CHILD_NO_SPEECH_MS} ms`, () => {
    vi.useFakeTimers();
    const t = connected();
    t.s.beginChildTurn();
    vi.advanceTimersByTime(CHILD_NO_SPEECH_MS + 10);
    expect(t.turns).toEqual([true, false]);
  });

  it("đã nói thì không bị cắt bởi hạn 'không nói gì'", () => {
    vi.useFakeTimers();
    const t = connected();
    t.s.beginChildTurn();
    for (let i = 0; i < 20; i++) t.internals.onMic(speech());
    vi.advanceTimersByTime(CHILD_NO_SPEECH_MS + 10);
    expect(t.turns).toEqual([true]);
  });
});

describe("bỏ lượt, gửi chữ", () => {
  it("cancelChildTurn đóng activity, tắt lượt, bỏ câu trả lời của lượt đó và lời gọi vẽ tới trễ", () => {
    const t = connected();
    t.internals.session = { sendRealtimeInput: t.sendRealtimeInput, sendClientContent: vi.fn(), sendToolResponse: vi.fn(), close: vi.fn() };
    const shown = vi.fn();
    t.s.on("showVisual", shown);
    t.s.beginChildTurn();
    t.s.cancelChildTurn();
    t.internals.onMic(frame());
    expect(t.kinds()).toEqual(["start", "end"]);
    expect(t.turns).toEqual([true, false]);
    expect(t.states.at(-1)).not.toBe("thinking");
    const call = { id: "v1", name: "show_visual", args: { topic: "Mưa", ageBand: "5-6", kind: "cycle", keyIdea: "Nước bay lên" } };
    t.internals.onMessage({ toolCall: { functionCalls: [call] } });
    expect(shown).not.toHaveBeenCalled();
    // Câu chữ mở lượt mới; server đóng lượt bỏ rồi mới tới lượt này → lại nghe Annie.
    t.s.sendText("Vì sao trời mưa?");
    t.internals.onMessage({ serverContent: { turnComplete: true } });
    t.internals.onMessage({ toolCall: { functionCalls: [{ ...call, id: "v2" }] } });
    expect(shown).toHaveBeenCalledTimes(1);
  });

  it("cancelChildTurn ngoài lượt → không gửi gì", () => {
    const t = connected();
    t.s.cancelChildTurn();
    expect(t.kinds()).toEqual([]);
  });

  it("sendText khi đang nghe → Annie nghĩ ngay", () => {
    const t = connected();
    t.s.sendText("Vì sao trời mưa?");
    expect(t.states.at(-1)).toBe("thinking");
  });
});
