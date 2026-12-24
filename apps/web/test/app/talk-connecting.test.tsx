// @vitest-environment jsdom
import "./dom-setup";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TalkScreen } from "../../app/talk/TalkScreen";
import { MockLiveSession } from "@/voice/mockSession";
import { saveConsent } from "@/session/consent";
import type { VoiceEmitter } from "@/voice/emitter";
import { GUIDES } from "@/lessons/common";

/** Phiên "live" giả: các sự kiện do test tự phát, lệnh start/stop/sendText chỉ được ghi lại. */
function liveSession() {
  const s = new MockLiveSession({ speech: null });
  Object.defineProperty(s, "mode", { value: "live" });
  const em = (s as unknown as { em: VoiceEmitter }).em;
  return {
    s,
    em,
    start: vi.spyOn(s, "start").mockImplementation(async () => {}),
    stop: vi.spyOn(s, "stop").mockImplementation(() => {}),
    send: vi.spyOn(s, "sendText").mockImplementation(() => {}),
  };
}

function fakeVoice() {
  return { say: vi.fn(), stop: vi.fn() };
}

beforeEach(() => saveConsent(false));
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

async function cupButton() {
  const cup = (await screen.findByRole("button", { name: "Nói chuyện với Annie" })) as HTMLButtonElement;
  await waitFor(() => expect(cup.disabled).toBe(false));
  return cup;
}

/** Chạm cốc nhiều lần cách nhau quá khoảng chống chạm đúp. */
async function tapAgain(cup: HTMLButtonElement) {
  await act(() => new Promise((r) => setTimeout(r, 450)));
  fireEvent.click(cup);
}

describe("không mic: cốc thử lại và lần nào cũng nói", () => {
  it("lỗi mạng → chạm cốc nối lại (không mic) và thôi báo lỗi", async () => {
    const live = liveSession();
    const voice = fakeVoice();
    const { container } = render(<TalkScreen createSession={async () => live.s} lessonVoice={voice} />);
    const cup = await cupButton();
    act(() => live.em.emit("state", "error"));
    act(() => live.em.emit("error", { code: "network", message: "x" }));
    expect(voice.say.mock.calls.at(-1)![0]).toBe(GUIDES.offline);
    fireEvent.click(cup);
    expect(live.start).toHaveBeenCalledWith({ mic: false });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.querySelector(".dk-caption")!.textContent).not.toBe(GUIDES.offline);
  });

  it("mic bị chặn → mỗi lần chạm cốc lại nói lời dặn, không xin mic lại", async () => {
    const live = liveSession();
    const voice = fakeVoice();
    render(<TalkScreen createSession={async () => live.s} lessonVoice={voice} />);
    const cup = await cupButton();
    act(() => live.em.emit("error", { code: "mic_denied", message: "x" }));
    const said = () => voice.say.mock.calls.filter(([t]) => t === GUIDES.micDenied).length;
    expect(said()).toBe(1);
    fireEvent.click(cup);
    expect(said()).toBe(2);
    await tapAgain(cup);
    expect(said()).toBe(3);
    expect(live.start).not.toHaveBeenCalled();
  });

  it("không lỗi → chạm cốc lần nào cũng nhắc chạm món", async () => {
    const live = liveSession();
    const voice = fakeVoice();
    render(<TalkScreen createSession={async () => live.s} lessonVoice={voice} />);
    const cup = await cupButton();
    fireEvent.click(cup);
    await tapAgain(cup);
    expect(voice.say.mock.calls.filter(([t]) => t === GUIDES.noMic)).toHaveLength(2);
  });
});

describe("đang kết nối: mở tờ ba mẹ hay về nhà là huỷ hết", () => {
  it("chìa khóa → đóng phiên, câu đang chờ không được gửi tiếp", async () => {
    const live = liveSession();
    const { container } = render(<TalkScreen createSession={async () => live.s} lessonVoice={fakeVoice()} />);
    await cupButton();
    act(() => live.em.emit("state", "connecting"));
    fireEvent.click(screen.getByRole("button", { name: "Thông tin cho ba mẹ" }));
    expect(live.stop).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".pa-talk")!.getAttribute("data-voice")).toBe("idle");
  });

  it("nhà nhỏ → đóng phiên", async () => {
    const live = liveSession();
    render(<TalkScreen createSession={async () => live.s} lessonVoice={fakeVoice()} />);
    await cupButton();
    act(() => live.em.emit("showVisual", { topic: "Vì sao trời mưa?", ageBand: "5-6", kind: "cycle", keyIdea: "Mưa.", steps: ["a", "b"] }));
    act(() => live.em.emit("state", "connecting"));
    fireEvent.click(screen.getByRole("button", { name: "Về với Annie" }));
    expect(live.stop).toHaveBeenCalledTimes(1);
  });
});
