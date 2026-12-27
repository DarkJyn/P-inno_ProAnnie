// @vitest-environment jsdom
import "../app/dom-setup";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { VoiceEmitter } from "@/voice/emitter";
import type { VoiceEvents, VoiceSession, VoiceState } from "@/voice/types";
import { useTalk } from "@/session/useTalk";
import { CONSENT_KEY } from "@/session/consent";

class FakeSession implements VoiceSession {
  readonly mode = "live" as const;
  readonly em = new VoiceEmitter();
  start = vi.fn(async () => {});
  stop = vi.fn();
  interrupt = vi.fn();
  beginChildTurn = vi.fn(() => act(() => this.em.emit("childTurn", true)));
  endChildTurn = vi.fn(() => act(() => this.em.emit("childTurn", false)));
  cancelChildTurn = vi.fn();
  sendText = vi.fn();
  on<K extends keyof VoiceEvents>(ev: K, cb: (p: VoiceEvents[K]) => void) {
    return this.em.on(ev, cb);
  }
  setState(s: VoiceState) {
    act(() => this.em.emit("state", s));
  }
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

async function mounted() {
  window.localStorage.setItem(CONSENT_KEY, "test");
  const s = new FakeSession();
  const factory = vi.fn(async () => s as VoiceSession);
  const r = renderHook(() => useTalk({ createSession: factory }));
  await waitFor(() => expect(r.result.current.ready).toBe(true));
  return { s, r, factory };
}

describe("useTalk: nút mic khi đang nghĩ / đang kết nối (#12)", () => {
  it("thinking → bấm mic = bé nói luôn (beginChildTurn tự dừng Annie)", async () => {
    const { s, r } = await mounted();
    s.setState("thinking");
    act(() => r.result.current.pressMic());
    expect(s.beginChildTurn).toHaveBeenCalledTimes(1);
    expect(s.stop).not.toHaveBeenCalled();
  });

  it("connecting → bấm mic = stop(), về idle", async () => {
    const { s, r } = await mounted();
    s.setState("connecting");
    act(() => r.result.current.pressMic());
    expect(s.stop).toHaveBeenCalledTimes(1);
    expect(r.result.current.voiceState).toBe("idle");
  });
});

describe("useTalk: chưa đồng ý thì không tạo phiên (#4)", () => {
  it("không có consent → không gọi factory (không mint token)", async () => {
    const factory = vi.fn(async () => new FakeSession() as VoiceSession);
    const r = renderHook(() => useTalk({ createSession: factory }));
    await new Promise((res) => setTimeout(res, 10));
    expect(factory).not.toHaveBeenCalled();
    expect(r.result.current.ready).toBe(false);
  });

  it("có consent → tạo phiên ngay lúc mount (tải sẵn)", async () => {
    const { factory } = await mounted();
    expect(factory).toHaveBeenCalledTimes(1);
  });
});

describe("useTalk: hội thoại theo lượt", () => {
  it("chưa kết nối: bấm mic = kết nối + mở lượt của bé ngay trong cú chạm", async () => {
    const { s, r } = await mounted();
    act(() => r.result.current.pressMic());
    expect(s.start).toHaveBeenCalledTimes(1);
    expect(s.beginChildTurn).toHaveBeenCalledTimes(1);
    expect(r.result.current.childTurn).toBe(true);
  });

  it("đang nghe lượt của bé: bấm lần nữa = gửi (endChildTurn)", async () => {
    const { s, r } = await mounted();
    s.setState("listening");
    act(() => r.result.current.pressMic());
    expect(s.beginChildTurn).toHaveBeenCalledTimes(1);
    act(() => r.result.current.pressMic());
    expect(s.endChildTurn).toHaveBeenCalledTimes(1);
    expect(r.result.current.childTurn).toBe(false);
  });

  it("Annie đang nói: bấm mic = mở lượt của bé (không cần chạm Annie trước)", async () => {
    const { s, r } = await mounted();
    s.setState("speaking");
    act(() => r.result.current.pressMic());
    expect(s.beginChildTurn).toHaveBeenCalledTimes(1);
  });

  it("Annie: chờ bé bấm = idle; bé đang nói = listening", async () => {
    const { s, r } = await mounted();
    s.setState("listening");
    expect(r.result.current.annieState).toBe("idle");
    act(() => r.result.current.pressMic());
    expect(r.result.current.annieState).toBe("listening");
  });
});

describe("useTalk: trả lời ngắn", () => {
  it("cất cảnh cũ và câu đố của nó", async () => {
    const { s, r } = await mounted();
    act(() => s.em.emit("showVisual", { topic: "Con voi với con cá", ageBand: "5-6", kind: "compare", keyIdea: "Voi to hơn", things: ["con voi", "con cá"] }));
    expect(r.result.current.plan).not.toBeNull();
    act(() => s.em.emit("shortAnswer", { question: "Hươu cao cổ ăn gì?" }));
    expect(r.result.current.plan).toBeNull();
    expect(r.result.current.quizOpen).toBe(false);
  });
});
