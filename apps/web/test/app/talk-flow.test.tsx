// @vitest-environment jsdom
import "./dom-setup";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { POST } from "../../app/api/illustrate/route";
import { TalkScreen } from "../../app/talk/TalkScreen";
import { MockLiveSession } from "@/voice/mockSession";
import { CONSENT_KEY } from "@/session/consent";

let session: MockLiveSession;

beforeEach(() => {
  window.localStorage.setItem(CONSENT_KEY, "test");
  delete process.env.GEMINI_API_KEY;
  // fetch → gọi thẳng route thật (mock illustrator, không mạng).
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => POST(new Request(new URL(url, "http://localhost"), init)));
  session = new MockLiveSession({ speech: null, thinkMs: 20, stepMs: 60 });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("/talk (mock) — một lượt đầy đủ", () => {
  it('hỏi "Vì sao trời mưa?" → Scene hiện → chạm đáp án → sendText "[Bé chọn: …]"', async () => {
    const sendText = vi.spyOn(session, "sendText");
    const { container } = render(<TalkScreen forceMock createSession={async () => session} />);

    const input = await screen.findByLabelText("Câu hỏi cho Annie");
    await waitFor(() => expect(screen.getByRole("button", { name: "Gửi câu hỏi" })).toBeDefined());
    fireEvent.change(input, { target: { value: "Vì sao trời mưa?" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi câu hỏi" }));
    expect(sendText).toHaveBeenCalledWith("Vì sao trời mưa?");

    // Hình stream về và render Scene (Cycle) — empty state biến mất
    await waitFor(() => expect(container.querySelector('[data-ek="scene"]')).not.toBeNull(), { timeout: 4000 });
    await waitFor(() => expect(container.querySelector('[data-ek="cycle"]')).not.toBeNull(), { timeout: 4000 });
    expect(container.querySelector(".pa-empty")).toBeNull();

    // Stream xong → Quiz bấm được
    const choice = await waitFor(
      () => {
        const b = screen.getByRole("button", { name: /^Hơi nước/ }) as HTMLButtonElement;
        expect(b.disabled).toBe(false);
        return b;
      },
      { timeout: 4000 },
    );
    fireEvent.click(choice);
    expect(sendText).toHaveBeenLastCalledWith("[Bé chọn: Hơi nước — đúng]");

    // Annie vui sau khi bé đúng
    await waitFor(() => expect(container.querySelector('[data-state="happy"]')).not.toBeNull());
  });

  it("chạm Annie khi đang nói → ngắt lời (interrupted), giữ hình", async () => {
    const interrupted = vi.fn();
    session.on("interrupted", interrupted);
    const { container } = render(<TalkScreen forceMock createSession={async () => session} />);
    const chip = await screen.findByRole("button", { name: "Hỏi: Vì sao trời mưa?" });
    await waitFor(() => expect((chip as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(chip);
    await waitFor(() => expect(container.querySelector('[data-ek="scene"]')).not.toBeNull(), { timeout: 4000 });
    await waitFor(() => expect(container.querySelector('.pa-talk[data-voice="speaking"]')).not.toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Chạm để ngắt lời" }));
    expect(interrupted).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-ek="scene"]')).not.toBeNull();
  });
});
