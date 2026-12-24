// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HandsFreeController } from "@/voice/handsFree";
import { EnergySpeechGate } from "@/voice/speechGate";
import { matchWake, mentionsAnnie } from "@/voice/wakeword";
import { IDLE_SLEEP_MS, WAKE_GREETING_MESSAGE } from "@/voice/config";
import type { VoiceEvents, VoiceSession } from "@/voice/types";
import type { WakeListenerOptions } from "@/voice/wakeword";

describe("matchWake", () => {
  it.each(["Annie ơi", "an ni ơi vì sao trời mưa", "Anh Ni ơi", "a ni ơi", "ê ni ơi", "ANNIE ƠI!", "Ani ơi", "Any ơi", "Enny ơi", "An nhi ơi", "Anh Nhi ơi", "Annie ới", "Annie ời", "Annie hỏi", "Annie", "Annie!", "An ơi", "Hanni ơi", "en ni ui"])("bắt: %s", (t) => {
    expect(matchWake(t)).toBe(true);
  });
  it.each(["Annie vẽ cho bé xem nhé", "con mèo ơi", "an ninh", "bé ơi", "anh ơi cho em hỏi cái này", "an toàn", "Annie đây", "nói đi em ơi", "ni lông"])("bỏ qua: %s", (t) => {
    expect(matchWake(t)).toBe(false);
  });
  it("đếm Annie tự xưng", () => {
    expect(mentionsAnnie("Để Annie vẽ nhé. Annie đây!")).toBe(2);
  });
});

describe("EnergySpeechGate", () => {
  const frame = (amp: number) => new Int16Array(320).fill(amp);
  it("mở khi có tiếng nói liên tục ≥ 200 ms, không mở với tiếng nền", () => {
    const g = new EnergySpeechGate();
    for (let i = 0; i < 50; i++) expect(g.push(frame(100))).toBe(false);
    let opened = -1;
    for (let i = 0; i < 20; i++) if (g.push(frame(4000)) && opened < 0) opened = i;
    expect(opened).toBe(9); // 10 khung × 20 ms
  });
  it("tiếng cạch ngắn không mở", () => {
    const g = new EnergySpeechGate();
    for (let i = 0; i < 3; i++) g.push(frame(5000));
    for (let i = 0; i < 20; i++) expect(g.push(frame(50))).toBe(false);
  });
});

class FakeSession implements VoiceSession {
  readonly mode = "live" as const;
  handlers: Record<string, Array<(p: unknown) => void>> = {};
  start = vi.fn(async () => {});
  stop = vi.fn();
  interrupt = vi.fn();
  beginChildTurn = vi.fn();
  endChildTurn = vi.fn();
  cancelChildTurn = vi.fn();
  sendText = vi.fn();
  setAutoTurn = vi.fn();
  on<K extends keyof VoiceEvents>(ev: K, cb: (p: VoiceEvents[K]) => void) {
    (this.handlers[ev] ??= []).push(cb as (p: unknown) => void);
    return () => {};
  }
  emit<K extends keyof VoiceEvents>(ev: K, p: VoiceEvents[K]) {
    for (const cb of this.handlers[ev] ?? []) cb(p);
  }
}

describe("HandsFreeController", () => {
  let s: FakeSession;
  let wake: () => void;
  let now = 0;
  let hf: HandsFreeController;
  beforeEach(() => {
    vi.useFakeTimers();
    s = new FakeSession();
    now = 10_000;
    hf = new HandsFreeController({
      session: s,
      now: () => now,
      createListener: (o: WakeListenerOptions) => {
        wake = () => o.onWake("annie ơi");
        return { start() {}, stop() {}, running: true };
      },
    });
    hf.enable();
  });
  afterEach(() => vi.useRealTimers());

  it("ngủ → gọi → thức: mở phiên + tự nhận lượt; im → chào trước", () => {
    expect(hf.state).toBe("asleep");
    expect(s.start).not.toHaveBeenCalled();
    wake();
    expect(hf.state).toBe("awake");
    expect(s.setAutoTurn).toHaveBeenCalledWith(true);
    expect(s.start).toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    expect(s.sendText).toHaveBeenCalledWith(WAKE_GREETING_MESSAGE);
  });

  it("bé hỏi luôn sau khi gọi → không chào", () => {
    wake();
    s.emit("childTurn", true);
    vi.advanceTimersByTime(2000);
    expect(s.sendText).not.toHaveBeenCalled();
  });

  it("im lâu khi đang nghe → ngủ, đóng phiên", () => {
    wake();
    s.emit("state", "listening");
    vi.advanceTimersByTime(IDLE_SLEEP_MS + 10);
    expect(hf.state).toBe("asleep");
    expect(s.stop).toHaveBeenCalled();
  });

  it("gọi khi Annie đang nói → ngắt lời; trừ khi Annie vừa tự xưng tên", () => {
    wake();
    s.emit("state", "speaking");
    s.emit("transcript", { role: "annie", text: "Để Annie vẽ", final: false });
    now += 500;
    wake();
    expect(s.interrupt).not.toHaveBeenCalled();
    now += 3000;
    wake();
    expect(s.interrupt).toHaveBeenCalledTimes(1);
  });
});
