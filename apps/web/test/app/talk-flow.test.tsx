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
    expect(screen.queryByRole("button", { name: /^Đám mây/ })).toBeNull();

    const choice = await screen.findByRole("button", { name: /^Đám mây/ }, { timeout: 4000 });
    fireEvent.click(choice);
    fireEvent.click(choice);
    expect(sendText.mock.calls.filter(([m]) => m === "[Bé chọn: Đám mây — đúng]")).toHaveLength(1);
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

  it("mock: chạm cốc = bé nói, chạm lần nữa = gửi câu mẫu; chạm đúp không gửi lượt rỗng", async () => {
    const sendText = vi.spyOn(session, "sendText");
    const { container } = render(<TalkScreen forceMock createSession={async () => session} />);
    const cup = (await screen.findByRole("button", { name: "Nói chuyện với Annie" })) as HTMLButtonElement;
    await waitFor(() => expect(cup.disabled).toBe(false));
    fireEvent.click(cup);
    fireEvent.click(cup);
    expect(container.querySelector(".dk-caption")?.textContent).toBe("Annie đang nghe đây!");
    expect(sendText).not.toHaveBeenCalled();
    await act(() => new Promise((r) => setTimeout(r, 450)));
    fireEvent.click(screen.getByRole("button", { name: "Gửi lời cho Annie" }));
    expect(sendText.mock.calls).toEqual([["Vì sao trời mưa?"]]);
    await waitFor(() => expect(root(container).getAttribute("data-scene")).toBe("lesson"));
  });

  it("chạm đúp một món → một câu hỏi; về bàn thì không lặp lại câu cũ", async () => {
    const sendText = vi.spyOn(session, "sendText");
    const { container } = render(<TalkScreen forceMock createSession={async () => session} />);
    const card = (await screen.findByRole("button", { name: "Hỏi: Vì sao trời mưa?" })) as HTMLButtonElement;
    await waitFor(() => expect(card.disabled).toBe(false));
    fireEvent.click(card);
    fireEvent.click(card);
    expect(sendText).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(root(container).getAttribute("data-scene")).toBe("lesson"));
    fireEvent.click(screen.getByRole("button", { name: "Về với Annie" }));
    expect(container.querySelector(".dk-caption")?.textContent).toBe("Bé muốn hỏi gì nữa nào?");
  });

  it("không dùng mic (phiên live): chạm cốc được nhắc chạm món, không mở lượt nói", async () => {
    Object.defineProperty(session, "mode", { value: "live" });
    const begin = vi.spyOn(session, "beginChildTurn");
    const { container } = render(<TalkScreen noMic createSession={async () => session} />);
    const cup = (await screen.findByRole("button", { name: "Nói chuyện với Annie" })) as HTMLButtonElement;
    await waitFor(() => expect(cup.disabled).toBe(false));
    fireEvent.click(cup);
    expect(begin).not.toHaveBeenCalled();
    expect(container.querySelector(".dk-caption")?.textContent).toBe("Bé chạm một món trên bàn để hỏi nhé!");
  });
});
