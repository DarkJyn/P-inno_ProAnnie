// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { MicGate } from "@/voice/bargeIn";
import { parseBargeInMode } from "@/voice/config";
import { LiveVoiceSession } from "@/voice/liveSession";

/** Phiên live "đã kết nối" với socket giả (không mạng, không AudioContext). */
function connected(mode: "tap" | "voice") {
  const s = new LiveVoiceSession(null, { bargeInMode: mode });
  const sendRealtimeInput = vi.fn();
  const internals = s as unknown as {
    session: unknown;
    open: boolean;
    signal(x: string): void;
    onMic(pcm: Int16Array): void;
    onMessage(m: unknown): void;
    playback: unknown;
  };
  internals.session = { sendRealtimeInput, close: vi.fn() };
  internals.open = true;
  const clear = vi.fn();
  const enqueue = vi.fn();
  internals.playback = { clear, enqueue, interrupt: vi.fn() };
  internals.signal("start");
  internals.signal("connected");
  return { s, internals, sendRealtimeInput, clear, enqueue };
}

const frame = () => new Int16Array(320);

describe("barge-in mode config", () => {
  it("mặc định tap; chỉ 'voice' mới bật voice", () => {
    expect(parseBargeInMode(undefined)).toBe("tap");
    expect(parseBargeInMode("")).toBe("tap");
    expect(parseBargeInMode(" Voice ")).toBe("voice");
    expect(parseBargeInMode("xyz")).toBe("tap");
  });

  it("MicGate: tap đóng khi Annie nói, voice luôn mở", () => {
    const tap = new MicGate("tap");
    expect(tap.open).toBe(true);
    tap.setAnnieSpeaking(true);
    expect(tap.open).toBe(false);
    tap.setAnnieSpeaking(false);
    expect(tap.open).toBe(true);
    const voice = new MicGate("voice");
    voice.setAnnieSpeaking(true);
    expect(voice.open).toBe(true);
  });
});

describe("LiveVoiceSession mic gate (capture path)", () => {
  it("tap: bỏ khung mic khi Annie đang nói, gửi lại sau khi bé chạm ngắt lời", () => {
    const { s, internals, sendRealtimeInput, clear } = connected("tap");
    const states: string[] = [];
    let interrupted = 0;
    s.on("state", (st) => states.push(st));
    s.on("interrupted", () => interrupted++);

    const audioSends = () => sendRealtimeInput.mock.calls.filter((c) => c[0]?.audio).length;
    internals.onMic(frame());
    expect(audioSends()).toBe(1); // đang nghe → gửi

    internals.signal("audioStart"); // Annie bắt đầu nói
    internals.onMic(frame());
    internals.onMic(frame());
    expect(audioSends()).toBe(1); // bị chặn, không đệm
    expect(sendRealtimeInput).toHaveBeenCalledWith({ audioStreamEnd: true }); // báo VAD server

    s.interrupt();
    expect(clear).toHaveBeenCalled();
    expect(interrupted).toBe(1);
    expect(states.at(-1)).toBe("listening");

    internals.onMic(frame());
    expect(audioSends()).toBe(2); // mở lại
  });

  it("tap: sau khi ngắt, audio còn lại của lượt cũ bị bỏ tới turnComplete", () => {
    const { s, internals, enqueue } = connected("tap");
    internals.signal("audioStart");
    s.interrupt();
    const audio = { serverContent: { modelTurn: { parts: [{ inlineData: { data: "AAAA", mimeType: "audio/pcm" } }] } } };
    internals.onMessage(audio);
    expect(enqueue).not.toHaveBeenCalled();
    internals.onMessage({ serverContent: { turnComplete: true } });
    internals.onMessage(audio);
    expect(enqueue).toHaveBeenCalledTimes(1);
  });

  it("voice: vẫn gửi mic khi Annie nói (VAD server tự ngắt)", () => {
    const { internals, sendRealtimeInput } = connected("voice");
    internals.signal("audioStart");
    internals.onMic(frame());
    expect(sendRealtimeInput).toHaveBeenCalledTimes(1);
  });

  it("interrupt() khi Annie không nói → không làm gì", () => {
    const { s, clear } = connected("tap");
    const cb = vi.fn();
    s.on("interrupted", cb);
    s.interrupt();
    expect(cb).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
  });
});
