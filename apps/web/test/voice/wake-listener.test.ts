// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createWakeListener } from "@/voice/wakeword";

/** SpeechRecognition giả: ghi lại các instance để test điều khiển onerror/onend. */
class FakeSR {
  static all: FakeSR[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  started = false;
  onresult: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  constructor() {
    FakeSR.all.push(this);
  }
  start() {
    this.started = true;
  }
  stop() {}
  abort() {
    this.onerror?.({ error: "aborted" });
    this.onend?.();
  }
  /** Bị tab/ứng dụng khác huỷ. */
  foreignAbort() {
    this.onerror?.({ error: "aborted" });
    this.onend?.();
  }
}

function setHidden(hidden: boolean) {
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
  document.dispatchEvent(new Event("visibilitychange"));
}

describe("createWakeListener", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeSR.all = [];
    (window as unknown as { webkitSpeechRecognition: unknown }).webkitSpeechRecognition = FakeSR;
    setHidden(false);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("bị tab khác huỷ liên tục → chờ lâu dần, không giành nhau mỗi 150 ms", () => {
    const l = createWakeListener({ onWake: () => {} })!;
    l.start();
    expect(FakeSR.all).toHaveLength(1);
    FakeSR.all[0]!.foreignAbort();
    vi.advanceTimersByTime(500);
    expect(FakeSR.all).toHaveLength(1); // chưa bật lại ngay
    vi.advanceTimersByTime(1000);
    expect(FakeSR.all).toHaveLength(2);
    FakeSR.all[1]!.foreignAbort();
    vi.advanceTimersByTime(1500);
    expect(FakeSR.all).toHaveLength(2); // lần 2 chờ lâu hơn
    vi.advanceTimersByTime(1500);
    expect(FakeSR.all).toHaveLength(3);
    l.stop();
  });

  it("kết thúc bình thường (no-speech) → bật lại nhanh", () => {
    const l = createWakeListener({ onWake: () => {} })!;
    l.start();
    FakeSR.all[0]!.onend?.();
    vi.advanceTimersByTime(200);
    expect(FakeSR.all).toHaveLength(2);
    l.stop();
  });

  it("tab ẩn → dừng nghe; hiện lại → nghe tiếp", () => {
    const l = createWakeListener({ onWake: () => {} })!;
    l.start();
    setHidden(true);
    vi.advanceTimersByTime(10_000);
    expect(FakeSR.all).toHaveLength(1); // không bật lại khi ẩn
    setHidden(false);
    vi.advanceTimersByTime(200);
    expect(FakeSR.all).toHaveLength(2);
    expect(FakeSR.all[1]!.started).toBe(true);
    l.stop();
  });

  it("mở trang khi tab đang ẩn → chưa nghe cho tới khi hiện", () => {
    setHidden(true);
    const l = createWakeListener({ onWake: () => {} })!;
    l.start();
    expect(FakeSR.all).toHaveLength(0);
    setHidden(false);
    expect(FakeSR.all).toHaveLength(1);
    l.stop();
  });
});
