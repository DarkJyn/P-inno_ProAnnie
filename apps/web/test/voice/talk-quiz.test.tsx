// @vitest-environment jsdom
import "../app/dom-setup";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { VoiceEmitter } from "@/voice/emitter";
import type { VoiceEvents, VoiceSession, VoiceState } from "@/voice/types";
import { useTalk } from "@/session/useTalk";
import { CONSENT_KEY } from "@/session/consent";
import { matchMockAnswer } from "@/voice/mockScript";

class FakeSession implements VoiceSession {
  readonly mode = "live" as const;
  readonly em = new VoiceEmitter();
  start = vi.fn(async (_o?: { mic?: boolean }) => {});
  stop = vi.fn();
  interrupt = vi.fn();
  beginChildTurn = vi.fn();
  endChildTurn = vi.fn();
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

const PLAN = matchMockAnswer("Vì sao trời mưa?").plan!;
const right = { label: "Hơi nước", correct: true };
const wrong = { label: "Đá", correct: false };

async function answered() {
  window.localStorage.setItem(CONSENT_KEY, "test");
  const s = new FakeSession();
  const r = renderHook(() => useTalk({ createSession: async () => s as VoiceSession }));
  await waitFor(() => expect(r.result.current.ready).toBe(true));
  s.setState("thinking");
  act(() => s.em.emit("showVisual", PLAN));
  return { s, r, answer: (c: typeof right) => act(() => void r.result.current.answerQuiz(c)) };
}

describe("useTalk: kế hoạch thành kịch bản trên bàn", () => {
  it("dịch ngay trên máy, mỗi kế hoạch một id, không gọi mạng", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { s, r } = await answered();
    expect(r.result.current.script?.kind).toBe(PLAN.kind);
    const first = r.result.current.planId;
    act(() => s.em.emit("showVisual", { ...PLAN }));
    expect(r.result.current.planId).toBe(first + 1);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("câu đố chỉ mở khi Annie nói xong", async () => {
    const { s, r } = await answered();
    expect(r.result.current.quizOpen).toBe(false);
    s.setState("speaking");
    expect(r.result.current.quizOpen).toBe(false);
    s.setState("listening");
    expect(r.result.current.quizOpen).toBe(true);
  });
});

describe("useTalk: answerQuiz chỉ gửi một kết quả", () => {
  it("chạm hai lần liền (kể cả khi Annie còn nói) → một tin nhắn", async () => {
    const { s, answer } = await answered();
    s.setState("speaking");
    answer(wrong);
    answer(wrong);
    answer(right);
    expect(s.sendText.mock.calls).toEqual([["[Bé chọn: Đá — sai]"]]);
  });

  it("chọn sai, Annie nói xong → được chọn lại; đúng rồi thì khoá hẳn, Annie vui", async () => {
    const { s, r, answer } = await answered();
    s.setState("speaking");
    s.setState("listening");
    answer(wrong);
    s.setState("thinking");
    s.setState("speaking");
    s.setState("listening");
    answer(wrong); // lựa chọn đã thử: không gửi lại
    answer(right);
    expect(s.sendText).toHaveBeenCalledTimes(2);
    expect(s.sendText).toHaveBeenLastCalledWith("[Bé chọn: Hơi nước — đúng]");
    expect(r.result.current.annieState).toBe("happy");
    s.setState("speaking");
    s.setState("listening");
    answer({ label: "Khác", correct: false });
    expect(s.sendText).toHaveBeenCalledTimes(2);
  });
});

describe("useTalk: mic bị chặn", () => {
  it("chạm món trên bàn → hỏi qua phiên live không cần mic", async () => {
    const { s, r } = await answered();
    act(() => s.em.emit("error", { code: "mic_denied", message: "x" }));
    s.setState("error");
    act(() => r.result.current.ask("Vì sao trời mưa?"));
    expect(s.start).toHaveBeenLastCalledWith({ mic: false });
  });
});
