// @vitest-environment jsdom
import "./dom-setup";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { compileStage } from "@proannie/edukit/stage";
import { TalkScreen } from "../../app/talk/TalkScreen";
import { MockLiveSession } from "@/voice/mockSession";
import { matchMockAnswer } from "@/voice/mockScript";
import { micAllowed, saveConsent } from "@/session/consent";
import { MENU_ASK } from "@/world/deskShot";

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
