// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { initialMachine, reduceVoice, type VoiceSignal } from "@/voice/state";
import { LiveVoiceSession } from "@/voice/liveSession";

function run(signals: VoiceSignal[]) {
  let m = initialMachine;
  return signals.map((s) => (m = reduceVoice(m, s)).state);
}

describe("state machine: generationComplete / waitingForInput", () => {
  it("generationComplete giữ speaking tới khi phát hết, rồi listening (không cần chờ turnComplete)", () => {
    expect(run(["start", "connected", "childSpoke", "audioStart", "generationComplete", "audioDrained"])).toEqual([
      "connecting", "listening", "thinking", "speaking", "speaking", "listening",
    ]);
  });
  it("audio rỗng giữa lượt (rè mạng) khi chưa generationComplete → vẫn speaking", () => {
    expect(run(["start", "connected", "audioStart", "audioDrained"]).at(-1)).toBe("speaking");
  });
  it("genDone của lượt trước không làm lượt sau kết thúc sớm", () => {
    const out = run([
      "start", "connected", "audioStart", "generationComplete", "audioDrained", "turnComplete",
      "audioStart", "audioDrained",
    ]);
    expect(out.at(-1)).toBe("speaking");
  });
  it("waitingForInput: thinking → listening", () => {
    expect(run(["start", "connected", "childSpoke", "waitingForInput"]).at(-1)).toBe("listening");
  });
});

function live() {
  const s = new LiveVoiceSession(null, { bargeInMode: "voice" });
  const i = s as unknown as { session: unknown; open: boolean; signal(x: string): void; onMessage(m: unknown): void; playback: unknown };
  i.session = { sendRealtimeInput: vi.fn(), close: vi.fn() };
  i.open = true;
  i.playback = { clear: vi.fn(), enqueue: vi.fn(), interrupt: vi.fn() };
  i.signal("start");
  i.signal("connected");
  const states: string[] = [];
  const child: { text: string; final: boolean }[] = [];
  const ev = { waiting: 0, safety: 0, errors: 0 };
  s.on("state", (x) => states.push(x));
  s.on("transcript", (t) => t.role === "child" && child.push({ text: t.text, final: t.final }));
  s.on("waitingForChild", () => ev.waiting++);
  s.on("safetyRedirect", () => ev.safety++);
  s.on("error", () => ev.errors++);
  return { s, i, states, child, ev };
}

describe("LiveVoiceSession: tín hiệu ranh giới lượt", () => {
  it("waitingForInput → waitingForChild, giữ listening, không chốt transcript của bé", () => {
    const { i, states, child, ev } = live();
    i.onMessage({ serverContent: { inputTranscription: { text: "Vì sao" } } });
    expect(states.at(-1)).toBe("thinking");
    i.onMessage({ serverContent: { waitingForInput: true, turnComplete: true, interactionStatus: "IDLE" } });
    expect(ev.waiting).toBe(1);
    expect(states.at(-1)).toBe("listening");
    expect(child.every((c) => !c.final)).toBe(true);
    i.onMessage({ serverContent: { inputTranscription: { text: " trời mưa?", finished: true } } });
    expect(child.at(-1)).toEqual({ text: "Vì sao trời mưa?", final: true });
  });

  it("turnCompleteReason NEED_MORE_INPUT → như waitingForInput", () => {
    const { i, ev, states } = live();
    i.signal("childSpoke");
    i.onMessage({ serverContent: { turnComplete: true, turnCompleteReason: "NEED_MORE_INPUT" } });
    expect(ev.waiting).toBe(1);
    expect(states.at(-1)).toBe("listening");
  });

  it("RESPONSE_REJECTED / PROHIBITED_INPUT_CONTENT → safetyRedirect, không error", () => {
    const { i, ev } = live();
    i.onMessage({ serverContent: { turnComplete: true, turnCompleteReason: "RESPONSE_REJECTED" } });
    i.onMessage({ serverContent: { turnComplete: true, turnCompleteReason: "PROHIBITED_INPUT_CONTENT" } });
    expect(ev.safety).toBe(2);
    expect(ev.errors).toBe(0);
  });

  it("MALFORMED_FUNCTION_CALL → chỉ cảnh báo", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { i, ev } = live();
    i.onMessage({ serverContent: { turnComplete: true, turnCompleteReason: "MALFORMED_FUNCTION_CALL" } });
    expect(warn).toHaveBeenCalled();
    expect(ev.safety + ev.errors + ev.waiting).toBe(0);
    warn.mockRestore();
  });

  it("generationComplete: speaking tới khi hàng đợi phát rỗng", () => {
    const { i, states } = live();
    i.signal("audioStart");
    i.onMessage({ serverContent: { generationComplete: true } });
    expect(states.at(-1)).toBe("speaking");
    i.signal("audioDrained");
    expect(states.at(-1)).toBe("listening");
  });
});
