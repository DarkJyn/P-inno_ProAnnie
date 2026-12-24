// @vitest-environment jsdom
import "./dom-setup";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { compileStage } from "@proannie/edukit/stage";
import { TalkScreen } from "../../app/talk/TalkScreen";
import { MockLiveSession } from "@/voice/mockSession";
import { matchMockAnswer } from "@/voice/mockScript";
import { micAllowed, saveConsent } from "@/session/consent";
import { MENU_ASK } from "@/world/deskShot";
import { bellCueMs } from "@/lessons/bell";
import { COMMON, GUIDES } from "@/lessons/common";

let session: MockLiveSession;

beforeEach(() => {
  session = new MockLiveSession({ speech: null, thinkMs: 20, stepMs: 60 });
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("món câu hỏi ở màn chính", () => {
  it.each(Object.values(MENU_ASK))("“%s” có câu đố bằng ít nhất hai vật chạm được", (question) => {
    const quiz = compileStage(matchMockAnswer(question).plan!)!.quiz!;
    expect(quiz.mode).not.toBe("voice");
    expect(quiz.choices.length).toBeGreaterThanOrEqual(2);
    expect(quiz.choices.filter((c) => c.correct)).toHaveLength(1);
  });
});

describe("ba mẹ chọn không dùng mic", () => {
  it("mở lại /talk không có ?typing=1 vẫn không bao giờ mở lượt nói", async () => {
    saveConsent(false);
    Object.defineProperty(session, "mode", { value: "live" });
    const begin = vi.spyOn(session, "beginChildTurn");
    const start = vi.spyOn(session, "start");
    render(<TalkScreen createSession={async () => session} />);
    const cup = (await screen.findByRole("button", { name: "Nói chuyện với Annie" })) as HTMLButtonElement;
    await waitFor(() => expect(cup.disabled).toBe(false));
    fireEvent.click(cup);
    expect(begin).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Hỏi: Vì sao trời mưa?" }));
    expect(start).toHaveBeenCalledWith({ mic: false });
  });

  it("đồng ý lại có mic thì nhớ có mic", () => {
    saveConsent(false);
    expect(micAllowed()).toBe(false);
    saveConsent(true);
    expect(micAllowed()).toBe(true);
  });
});

describe("tờ thông tin cho ba mẹ", () => {
  it("mở ra thì bàn phía sau đứng yên (inert), đóng thì trả lại", async () => {
    saveConsent();
    const { container } = render(<TalkScreen forceMock createSession={async () => session} />);
    await screen.findByRole("button", { name: "Hỏi: Vì sao trời mưa?" });
    fireEvent.click(screen.getByRole("button", { name: "Thông tin cho ba mẹ" }));
    expect(container.querySelector(".dk-plain")!.hasAttribute("inert")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Đóng" }));
    expect(container.querySelector(".dk-plain")!.hasAttribute("inert")).toBe(false);
  });
});

describe("lời nhắc không chồng, không che lời Annie", () => {
  /** Loa giả: mỗi lúc một câu; `now` là câu đang vang. */
  function fakeVoice() {
    const v = { now: null as string | null, say: vi.fn((text: string) => void (v.now = text)), stop: vi.fn(() => void (v.now = null)) };
    return v;
  }

  it("không mic: chạm cốc rồi chạm món bài → một giọng, phụ đề là lời mở bài", async () => {
    saveConsent(false);
    Object.defineProperty(session, "mode", { value: "live" });
    const voice = fakeVoice();
    const { container } = render(<TalkScreen createSession={async () => session} lessonVoice={voice} />);
    const cup = (await screen.findByRole("button", { name: "Nói chuyện với Annie" })) as HTMLButtonElement;
    await waitFor(() => expect(cup.disabled).toBe(false));
    fireEvent.click(cup);
    await waitFor(() => expect(voice.now).toBe(GUIDES.noMic));
    fireEvent.click(screen.getByRole("button", { name: "Làm cùng Annie: Vẽ con mèo" }));
    await waitFor(() => expect(container.querySelector(".pa-talk")!.getAttribute("data-doing")).toBe("intro"));
    expect(voice.now).toContain("Annie");
    expect(voice.now).not.toBe(GUIDES.noMic);
    expect(container.querySelector(".dk-caption")!.textContent).not.toBe(GUIDES.noMic);
  });

  it("đang chờ mở mic cho bài: chạm món hỏi bị bỏ qua, không có hai Annie", async () => {
    saveConsent();
    const send = vi.spyOn(session, "sendText");
    let open: (ok: boolean) => void = () => {};
    const ear = { open: () => new Promise<boolean>((res) => (open = res)), listen: () => undefined, close: () => undefined };
    const { container } = render(<TalkScreen forceMock createSession={async () => session} lessonVoice={fakeVoice()} lessonEar={ear} />);
    const ask = (await screen.findByRole("button", { name: "Hỏi: Vì sao trời mưa?" })) as HTMLButtonElement;
    await waitFor(() => expect(ask.disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Làm cùng Annie: Vẽ con mèo" }));
    fireEvent.click(ask);
    expect(send).not.toHaveBeenCalled();
    await act(async () => open(true));
    expect(container.querySelector(".pa-talk")!.getAttribute("data-doing")).toBe("intro");
  });
});

describe("chuông và câu đố", () => {
  it("chuông nhảy khi Annie nói tới việc làm xong", () => {
    expect(bellCueMs(COMMON.waiting)).toBeGreaterThan(0);
    expect(bellCueMs(`${COMMON.hello} Mình vẽ mèo nhé.`)).toBeGreaterThan(0);
    expect(bellCueMs(COMMON.waitingTalk)).toBe(0);
    expect(bellCueMs(COMMON.bye)).toBeNull();
  });

  it("câu đố ếch: một đáp án rõ ràng, lựa chọn sai không phải giai đoạn khác của ếch", () => {
    const quiz = compileStage(matchMockAnswer("Con ếch lớn lên thế nào?").plan!)!.quiz!;
    expect(quiz.mode).not.toBe("voice");
    expect(quiz.choices.map((c) => c.label).sort()).toEqual(["Con cá", "Con vịt con", "Nòng nọc"]);
    expect(quiz.choices.filter((c) => c.correct).map((c) => c.label)).toEqual(["Nòng nọc"]);
  });
});
