import { afterEach, expect, it, vi } from "vitest";
import { _resetBrowserSpeakerForTest, annieBrowserSpeaker } from "@/voice/browserVoice";

afterEach(() => {
  _resetBrowserSpeakerForTest();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("danh sách giọng nạp chậm hơn mức chờ: câu sau vẫn tìm ra giọng Việt, không kẹt im lặng cả phiên", async () => {
  vi.useFakeTimers();
  let voices: object[] = [];
  const speak = vi.fn();
  vi.stubGlobal("speechSynthesis", { getVoices: () => voices, speak, cancel: vi.fn(), addEventListener: vi.fn() });
  vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
  const s = annieBrowserSpeaker()!;
  const first = s.voiceName();
  await vi.advanceTimersByTimeAsync(4100);
  expect(await first).toBeNull();
  voices = [{ name: "Microsoft An", lang: "vi-VN" }];
  expect(await s.voiceName()).toBe("Microsoft An");
  s.speak("Chào bé");
  expect(speak).toHaveBeenCalledOnce();
});
it("Chrome trả danh sách làm hai đợt, đợt đầu chưa có giọng Việt: chờ đợt sau chứ không kết luận ngay", async () => {
  vi.useFakeTimers();
  let voices: object[] = [];
  let changed = () => {};
  vi.stubGlobal("speechSynthesis", { getVoices: () => voices, speak: vi.fn(), cancel: vi.fn(), addEventListener: (_: string, f: () => void) => (changed = f) });
  vi.stubGlobal("SpeechSynthesisUtterance", class {});
  const name = annieBrowserSpeaker()!.voiceName();
  voices = [{ name: "Google US", lang: "en-US" }];
  changed();
  voices = [...voices, { name: "Microsoft An", lang: "vi-VN" }];
  changed();
  await vi.advanceTimersByTimeAsync(10);
  expect(await Promise.race([name, Promise.resolve("chưa xong")])).toBe("Microsoft An");
});
