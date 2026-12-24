// @vitest-environment jsdom
import "./dom-setup";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TalkScreen } from "../../app/talk/TalkScreen";
import { MockLiveSession } from "@/voice/mockSession";
import { CONSENT_KEY } from "@/session/consent";
import type { VoiceEmitter } from "@/voice/emitter";

let session: MockLiveSession;
let fetchSpy: ReturnType<typeof vi.fn>;

beforeEach(() => {
  window.localStorage.setItem(CONSENT_KEY, "test");
  // Bàn học dựng hình ngay trên máy: cả lượt không được gọi mạng.
  fetchSpy = vi.fn();
  vi.stubGlobal("fetch", fetchSpy);
  session = new MockLiveSession({ speech: null, thinkMs: 20, stepMs: 60 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

const root = (c: HTMLElement) => c.querySelector(".pa-talk")!;

async function askRain() {
  const card = (await screen.findByRole("button", { name: "Hỏi: Vì sao trời mưa?" })) as HTMLButtonElement;
  await waitFor(() => expect(card.disabled).toBe(false));
  // Bé mầm non không gõ chữ: hỏi bằng cách chạm món (không có ô nhập).
  expect(screen.queryByRole("textbox")).toBeNull();
  fireEvent.click(card);
}

describe("/talk (mock) — một lượt đầy đủ, không WebGL", () => {
  it('hỏi "Vì sao trời mưa?" → Annie nói xong → chạm đáp án đúng một lần → sendText "[Bé chọn: …]"', async () => {
    const sendText = vi.spyOn(session, "sendText");
    const { container } = render(<TalkScreen forceMock createSession={async () => session} />);
    await askRain();
    expect(sendText).toHaveBeenCalledWith("Vì sao trời mưa?");
    await waitFor(() => expect(root(container).getAttribute("data-scene")).toBe("lesson"));
    // Đang nói thì chưa mời chọn.
    await waitFor(() => expect(root(container).getAttribute("data-voice")).toBe("speaking"));
    expect(screen.queryByRole("button", { name: /^Hơi nước/ })).toBeNull();

    const choice = await screen.findByRole("button", { name: /^Hơi nước/ }, { timeout: 4000 });
    fireEvent.click(choice);
    fireEvent.click(choice);
    expect(sendText.mock.calls.filter(([m]) => m === "[Bé chọn: Hơi nước — đúng]")).toHaveLength(1);
    expect(fetchSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Về với Annie" }));
    expect(root(container).getAttribute("data-scene")).toBe("hero");
  });

  it("chạm Annie khi đang nói → ngắt lời (interrupted), giữ cảnh trả lời", async () => {
    const interrupted = vi.fn();
    session.on("interrupted", interrupted);
    const { container } = render(<TalkScreen forceMock createSession={async () => session} />);
    await askRain();
    await waitFor(() => expect(root(container).getAttribute("data-voice")).toBe("speaking"));
    fireEvent.click(screen.getByRole("button", { name: "Annie đang nói. Chạm để ngắt lời" }));
    expect(interrupted).toHaveBeenCalledTimes(1);
    expect(root(container).getAttribute("data-scene")).toBe("lesson");
  });

  it("một câu chữ duy nhất ở mép bàn; lỗi mạng thành lời nói có role=alert", async () => {
    const { container } = render(<TalkScreen forceMock createSession={async () => session} />);
    await screen.findByRole("button", { name: "Hỏi: Vì sao trời mưa?" });
    await waitFor(() => expect(container.querySelector(".dk-caption")?.textContent).toBe("Chào bé! Bé muốn hỏi Annie gì nào?"));
    expect(container.querySelectorAll(".dk-caption")).toHaveLength(1);
    act(() => (session as unknown as { em: VoiceEmitter }).em.emit("error", { code: "network", message: "x" }));
    expect(screen.getByRole("alert").textContent).toBe("Mất kết nối rồi. Bé chạm vào cốc để thử lại nhé!");
  });

  it("nút ba mẹ mở tờ thông tin, ghi rõ chế độ thử nghiệm", async () => {
    render(<TalkScreen forceMock createSession={async () => session} />);
    await screen.findByRole("button", { name: "Hỏi: Vì sao trời mưa?" });
    expect(screen.queryByText(/thử nghiệm/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Thông tin cho ba mẹ" }));
    expect(screen.getByRole("dialog").textContent).toMatch(/chế độ thử nghiệm/);
  });
});
