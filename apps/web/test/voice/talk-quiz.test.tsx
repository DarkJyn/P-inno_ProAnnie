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

const PLAN = matchMockAnswer("Vì sao trời mưa?").plan!;
const right = { label: "Đám mây", correct: true };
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

describe("useTalk: bé trả lời câu đố bằng lời", () => {
  const say = (s: FakeSession, role: "child" | "annie", text: string, final = true) => act(() => s.em.emit("transcript", { role, text, final }));
  async function asked() {
    const a = await answered();
    a.s.setState("speaking");
    a.s.setState("listening");
    act(() => a.s.em.emit("childTurn", true));
    act(() => a.s.em.emit("childTurn", false));
    const { choices } = a.r.result.current.script!.quiz!;
    return { ...a, choices, at: choices.findIndex((c) => c.correct) };
  }
  it("nói đúng → hình mừng, không gửi thêm tin nào; chạm sau đó không tính nữa", async () => {
    const { s, r, choices, at, answer } = await asked();
    say(s, "child", choices[at]!.label + " ạ");
    expect(r.result.current.spokenAnswer).toMatchObject({ index: at, correct: true });
    answer(right);
    expect(s.sendText).not.toHaveBeenCalled();
  });
  it("chép lời không rõ nhưng Annie khen → vẫn mừng", async () => {
    const { s, r, at } = await asked();
    say(s, "child", "ừm");
    expect(r.result.current.spokenAnswer).toBeNull();
    say(s, "annie", "Đúng rồi!", false);
    expect(r.result.current.spokenAnswer).toMatchObject({ index: at, correct: true });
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
    vi.useFakeTimers();
    /** Xem lại xong, Annie đọc lại câu đố xong. */
    const review = () => {
      s.setState("thinking");
      s.setState("speaking");
      s.setState("listening");
      act(() => void vi.advanceTimersByTime(8000));
      s.setState("speaking");
      s.setState("listening");
    };
    answer(wrong);
    review();
    answer(wrong); // chạm lại đáp án sai: Annie gợi ý lại
    review();
    vi.useRealTimers();
    answer(right);
    expect(s.sendText.mock.calls.filter(([m]) => m.startsWith("[Bé chọn"))).toHaveLength(3);
    expect(s.sendText).toHaveBeenLastCalledWith("[Bé chọn: Đám mây — đúng]");
    expect(r.result.current.annieState).toBe("happy");
    s.setState("speaking");
    s.setState("listening");
    answer({ label: "Khác", correct: false });
    expect(s.sendText.mock.calls.filter(([m]) => m.startsWith("[Bé chọn"))).toHaveLength(3);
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

describe("useTalk: đáp án khi cốc đang nghe, khi đứt phiên", () => {
  it("bỏ lượt đang nghe trước khi gửi (đáp án và món trên bàn)", async () => {
    const { s, r, answer } = await answered();
    act(() => s.em.emit("childTurn", true));
    answer(wrong);
    expect(s.cancelChildTurn).toHaveBeenCalled();
    expect(r.result.current.childTurn).toBe(false);
    expect(s.cancelChildTurn.mock.invocationCallOrder[0]!).toBeLessThan(s.sendText.mock.invocationCallOrder[0]!);
    s.setState("listening"); // hết "đang nghĩ" mới nhận câu hỏi mới
    act(() => s.em.emit("childTurn", true));
    act(() => r.result.current.ask("3 cộng 2 bằng mấy?"));
    expect(r.result.current.childTurn).toBe(false);
  });

  it("phiên lỗi giữa câu đố: chạm đáp án thì mở lại phiên và khoá được nhả", async () => {
    const { s, answer } = await answered();
    s.setState("speaking");
    answer(wrong);
    s.setState("error");
    answer(wrong);
    expect(s.start).toHaveBeenCalledTimes(1);
    expect(s.sendText).toHaveBeenCalledTimes(2);
  });

  it("đang nghĩ thì chỉ nhận một câu hỏi", async () => {
    const { s, r } = await answered();
    s.setState("listening");
    act(() => r.result.current.ask("Vì sao trời mưa?"));
    s.setState("thinking");
    act(() => r.result.current.ask("3 cộng 2 bằng mấy?"));
    expect(s.sendText).toHaveBeenCalledTimes(1);
  });

  it("chọn sai trong cảnh: diễn lại nhịp dẫn tới đáp án rồi về nhịp cuối", async () => {
    const { s, r, answer } = await answered();
    s.setState("speaking");
    s.setState("listening");
    vi.useFakeTimers();
    answer(wrong);
    const seen: (number | null)[] = [];
    for (const ms of [900, 2100, 2800]) {
      act(() => void vi.advanceTimersByTime(ms));
      seen.push(r.result.current.focusStep);
    }
    vi.useRealTimers();
    expect(seen).toEqual([2, 3, 4]);
  });

  it("server huỷ lời gọi vẽ → cất hình", async () => {
    const { s, r } = await answered();
    act(() => s.em.emit("visualCancelled", undefined));
    expect(r.result.current.plan).toBeNull();
  });
});

describe("useTalk: chọn sai thì xem lại rồi mới hỏi lại", () => {
  it("đóng đáp án trong lúc diễn lại, Annie đọc lại câu đố rồi mới mở", async () => {
    const { s, r, answer } = await answered();
    s.setState("speaking");
    s.setState("listening");
    vi.useFakeTimers();
    answer(wrong);
    expect(r.result.current.reviewing).toBe(true);
    s.setState("speaking");
    s.setState("listening"); // Annie động viên xong, hình còn đang diễn lại
    act(() => vi.advanceTimersByTime(1000));
    expect(r.result.current.quizOpen).toBe(false);
    expect(r.result.current.reviewing).toBe(true);
    answer(right);
    expect(s.sendText).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(8000));
    expect(s.sendText).toHaveBeenLastCalledWith(`[Hỏi lại: ${PLAN.quiz!.question}]`);
    expect(r.result.current.reviewing).toBe(false);
    s.setState("speaking");
    expect(r.result.current.quizOpen).toBe(false);
    s.setState("listening");
    expect(r.result.current.quizOpen).toBe(true);
    vi.useRealTimers();
  });

  it("bé về nhà giữa lúc xem lại → không hỏi lại nữa", async () => {
    const { s, r, answer } = await answered();
    vi.useFakeTimers();
    answer(wrong);
    act(() => r.result.current.leave());
    act(() => vi.advanceTimersByTime(20000));
    expect(s.sendText).toHaveBeenCalledTimes(1);
    expect(r.result.current.reviewing).toBe(false);
    vi.useRealTimers();
  });
});

describe("useTalk: món chạm lúc chưa sẵn / lúc Annie đang nghĩ", () => {
  it("phiên chưa sẵn: nhớ món cuối, Annie nghĩ, sẵn thì hỏi một lần", async () => {
    window.localStorage.setItem(CONSENT_KEY, "test");
    const s = new FakeSession();
    let open: (v: VoiceSession) => void = () => {};
    const r = renderHook(() => useTalk({ createSession: () => new Promise<VoiceSession>((res) => (open = res)) }));
    act(() => r.result.current.ask("Vì sao trời mưa?"));
    act(() => r.result.current.ask("Cây lớn lên như thế nào?"));
    expect(r.result.current.annieState).toBe("thinking");
    await act(async () => open(s as VoiceSession));
    await waitFor(() => expect(s.sendText.mock.calls).toEqual([["Cây lớn lên như thế nào?"]]));
    expect(r.result.current.annieState).not.toBe("thinking");
  });

  it("đang nghĩ về câu bé NÓI (không qua ask): chạm món không gửi câu thứ hai", async () => {
    window.localStorage.setItem(CONSENT_KEY, "test");
    const s = new FakeSession();
    const r = renderHook(() => useTalk({ createSession: async () => s as VoiceSession }));
    await waitFor(() => expect(r.result.current.ready).toBe(true));
    s.setState("thinking");
    act(() => r.result.current.ask("Vì sao trời mưa?"));
    expect(s.sendText).not.toHaveBeenCalled();
  });
});

describe("useTalk: nhờ Annie đọc lại câu đố thì đáp án luôn mở lại", () => {
  const cases: Record<string, VoiceState[]> = {
    "mất mạng": ["thinking", "error"],
    "phiên đóng": ["thinking", "idle"],
    "lượt không có tiếng": ["thinking", "listening"],
    "không bao giờ trả lời": ["thinking"],
    "đọc lại bình thường": ["thinking", "speaking", "listening"],
  };
  it.each(Object.entries(cases))("%s", async (_name, states) => {
    const { s, r, answer } = await answered();
    s.setState("speaking");
    s.setState("listening");
    vi.useFakeTimers();
    try {
      answer(wrong);
      s.setState("thinking");
      s.setState("speaking");
      act(() => vi.advanceTimersByTime(7900));
      s.setState("listening");
      expect(s.sendText).toHaveBeenCalledTimes(2); // kết quả, rồi lời nhờ đọc lại
      expect(r.result.current.quizOpen).toBe(false);
      for (const st of states) s.setState(st);
      act(() => vi.advanceTimersByTime(8100));
      expect(r.result.current.quizOpen).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
