// @vitest-environment jsdom
import "../app/dom-setup";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { POST } from "../../app/api/studio/route";
import { StudioScreen } from "../../app/studio/StudioScreen";
import { _resetBrowserSpeakerForTest } from "@/voice/browserVoice";
import { toSpoken } from "@/studio/speech";

/** speechSynthesis giả: xếp hàng như thật, mỗi câu phát onstart rồi onend sau 150 ms. */
function installFakeSynth() {
  const spoken: string[] = [];
  const queue: Array<{ text: string; onstart?: () => void; onend?: () => void }> = [];
  let busy = false;
  const pump = () => {
    const u = queue.shift();
    if (!u) return void (busy = false);
    busy = true;
    spoken.push(u.text);
    u.onstart?.();
    setTimeout(() => {
      u.onend?.();
      pump();
    }, 150);
  };
  class FakeUtterance {
    onstart?: () => void;
    onend?: () => void;
    onerror?: () => void;
    voice: unknown;
    lang = "";
    rate = 1;
    pitch = 1;
    constructor(public text: string) {}
  }
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: {
      getVoices: () => [{ name: "Giọng thử", lang: "vi-VN" }],
      addEventListener: () => {},
      speak: (u: FakeUtterance) => {
        queue.push(u);
        if (!busy) pump();
      },
      cancel: () => {
        queue.length = 0;
      },
    },
  });
  return spoken;
}

beforeEach(() => {
  delete process.env.GEMINI_API_KEY;
  window.localStorage.clear();
  _resetBrowserSpeakerForTest();
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => POST(new Request(new URL(url, "http://localhost"), init)));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(window, "speechSynthesis");
  _resetBrowserSpeakerForTest();
});

const ask = (q: string) => {
  fireEvent.change(screen.getByLabelText("Câu hỏi của bé"), { target: { value: q } });
  fireEvent.click(screen.getByRole("button", { name: /Hỏi Annie/ }));
};

describe("toSpoken", () => {
  it("bỏ số thứ tự bước và đọc phép tính bằng lời", () => {
    expect(toSpoken("2. Thêm 4 quả nữa.")).toBe("Thêm 4 quả nữa.");
    expect(toSpoken("3 + 4 = 7")).toBe("3 cộng 4 bằng 7");
    expect(toSpoken("9 - 4")).toBe("9 trừ 4");
  });
});

describe("/studio — giọng Annie", () => {
  it("đọc từng dòng theo thứ tự, mỗi bước đang đọc thì sáng trên hình, đọc xong thì bỏ sáng", async () => {
    const spoken = installFakeSynth();
    render(<StudioScreen />);
    ask("3 cộng 4 bằng mấy?");

    const step1 = await screen.findByRole("button", { name: /Đây là 3 quả táo/ }, { timeout: 8000 });
    const step2 = await screen.findByRole("button", { name: /Annie thêm 4 quả nữa/ }, { timeout: 8000 });
    await waitFor(() => expect(step1.getAttribute("aria-pressed")).toBe("true"), { timeout: 6000 });
    await waitFor(() => expect(step2.getAttribute("aria-pressed")).toBe("true"), { timeout: 6000 });
    await waitFor(() => expect(spoken).toHaveLength(5), { timeout: 6000 });
    expect(spoken[0]).toBe("Mình cùng đếm táo nhé!");
    expect(spoken[1]).toBe("Đây là 3 quả táo.");
    expect(spoken[3]).toMatch(/^Bé đếm tất cả/);
    expect(spoken[4]).toBe("Vậy 3 cộng 4 bằng mấy nhỉ?");
    await waitFor(() => expect(screen.getByRole("button", { name: /Annie thêm 4 quả nữa/ }).getAttribute("aria-pressed")).toBe("false"));
    expect(screen.getByText(/Giọng: Giọng thử/)).toBeDefined();
  }, 20_000);

  it("tắt giọng: không đọc gì; bật lại không đọc dồn lời cũ", async () => {
    const spoken = installFakeSynth();
    render(<StudioScreen />);
    fireEvent.click(screen.getByRole("switch", { name: /Annie đọc to/ }));
    expect(window.localStorage.getItem("proannie.studio.voice")).toBe("off");
    ask("Vì sao trời mưa?");
    await screen.findByRole("button", { name: /Chạy từng bước/ }, { timeout: 22_000 });
    expect(spoken).toHaveLength(0);
    fireEvent.click(screen.getByRole("switch", { name: /Annie đọc to/ }));
    await new Promise((r) => setTimeout(r, 100));
    expect(spoken).toHaveLength(0);
    // Nút "Nghe Annie đọc lại" là hành động chủ động nên vẫn đọc.
    fireEvent.click(screen.getByRole("button", { name: /Nghe Annie đọc lại/ }));
    await waitFor(() => expect(spoken.length).toBeGreaterThan(3), { timeout: 5000 });
  }, 30_000);
});
