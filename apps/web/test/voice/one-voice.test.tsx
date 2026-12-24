// @vitest-environment jsdom
/**
 * Một giọng duy nhất: mọi lời nói của app là giọng Annie.
 * - live: chạm nhãn → Annie (Gemini) đọc; chạm đếm → không phát tiếng trình duyệt.
 * - live + gõ chữ: vẫn dùng phiên live (không chuyển sang mock/giọng trình duyệt).
 * - mock: một giọng trình duyệt cố định, chọn tất định.
 */
import "../app/dom-setup";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { speak } from "@proannie/edukit";
import { VoiceEmitter } from "@/voice/emitter";
import type { VoiceEvents, VoiceSession, VoiceState } from "@/voice/types";
import { useTalk } from "@/session/useTalk";
import { CONSENT_KEY } from "@/session/consent";
import { pickAnnieBrowserVoice, tapToHearMessage } from "@/voice/browserVoice";

class FakeSession implements VoiceSession {
  readonly em = new VoiceEmitter();
  constructor(readonly mode: "live" | "mock" = "live") {}
  start = vi.fn(async (_o?: { mic?: boolean }) => {});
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

async function mounted(mode: "live" | "mock" = "live") {
  window.localStorage.setItem(CONSENT_KEY, "test");
  const s = new FakeSession(mode);
  const factory = vi.fn(async () => s as VoiceSession);
  const r = renderHook(() => useTalk({ createSession: factory }));
  await waitFor(() => expect(r.result.current.ready).toBe(true));
  return { s, r, factory };
}

describe("live: chạm-để-nghe đi qua giọng Annie", () => {
  it("chạm nhãn khi Annie đang nghe → sendText yêu cầu Annie đọc", async () => {
    const synth = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] };
    vi.stubGlobal("speechSynthesis", synth);
    const { s } = await mounted("live");
    s.setState("listening");
    speak("Nòng nọc", "label");
    expect(s.sendText).toHaveBeenCalledWith(tapToHearMessage("Nòng nọc"));
    expect(synth.speak).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("chạm đếm → không phát tiếng trình duyệt, không gửi lượt mới", async () => {
    const synth = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [] };
    vi.stubGlobal("speechSynthesis", synth);
    const { s } = await mounted("live");
    s.setState("listening");
    speak("3", "count");
    expect(s.sendText).not.toHaveBeenCalled();
    expect(synth.speak).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("gõ chữ (mic lỗi) ở chế độ live → vẫn live, mở phiên không cần mic", async () => {
    const { s, r, factory } = await mounted("live");
    act(() => r.result.current.typingFallback());
    expect(r.result.current.textOnly).toBe(true);
    act(() => r.result.current.ask("Vì sao trời mưa?"));
    expect(s.start).toHaveBeenCalledWith({ mic: false });
    expect(s.sendText).toHaveBeenCalledWith("Vì sao trời mưa?");
    expect(factory).toHaveBeenCalledTimes(1); // không tạo phiên mock mới
  });
});

describe("pickAnnieBrowserVoice (mock)", () => {
  const v = (name: string, lang: string) => ({ name, lang }) as SpeechSynthesisVoice;
  it("tất định: cùng danh sách (đảo thứ tự) → cùng một giọng tiếng Việt", () => {
    const list = [v("Microsoft An - Vietnamese", "vi-VN"), v("Google US English", "en-US"), v("Google Tiếng Việt", "vi-VN")];
    const a = pickAnnieBrowserVoice(list);
    const b = pickAnnieBrowserVoice([...list].reverse());
    expect(a?.name).toBe("Google Tiếng Việt");
    expect(b?.name).toBe(a?.name);
  });
  it("không có giọng tiếng Việt → null (không đọc bằng giọng tiếng Anh)", () => {
    expect(pickAnnieBrowserVoice([v("Google US English", "en-US")])).toBeNull();
  });
});
