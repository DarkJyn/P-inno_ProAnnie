// @vitest-environment jsdom
/** Bé chưa biết đọc: mọi câu Annie mời ở bàn chính đều phải có TIẾNG, không chỉ có chữ. */
import "./dom-setup";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { TalkScreen } from "../../app/talk/TalkScreen";
import { GUIDES } from "@/lessons/common";
import manifest from "@/lessons/clips.json";
import { sentencesOf } from "@/lessons/voice";
import { MockLiveSession } from "@/voice/mockSession";
import { CONSENT_KEY } from "@/session/consent";

let session: MockLiveSession;
let said: string[];
let stops: number;
const voice = { say: (t: string, end: () => void) => (said.push(t), void setTimeout(end, 5000)), stop: () => void stops++ };
const open = () => render(<TalkScreen forceMock createSession={async () => session} lessonVoice={voice} />);
const caption = (c: HTMLElement) => c.querySelector(".dk-caption")?.textContent;

beforeEach(() => {
  window.localStorage.setItem(CONSENT_KEY, "test");
  session = new MockLiveSession({ speech: null, thinkMs: 20, stepMs: 40 });
  said = [];
  stops = 0;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.localStorage.clear();
});

describe("lời mời có tiếng", () => {
  it("vào bàn: chào thành tiếng; chạm Annie lúc rảnh: mời lại", async () => {
    const { container } = open();
    await waitFor(() => expect(said).toEqual([GUIDES.greet]));
    expect(caption(container)).toBe(GUIDES.greet);
    fireEvent.click(screen.getByRole("button", { name: "Annie" }));
    expect(said).toEqual([GUIDES.greet, GUIDES.greet]);
  });

  it("hỏi một câu: lời mời im ngay; về nhà: mời hỏi tiếp thành tiếng", async () => {
    const { container } = open();
    await waitFor(() => expect(said).toHaveLength(1));
    const before = stops;
    fireEvent.click(screen.getByRole("button", { name: "Hỏi: Vì sao trời mưa?" }));
    await waitFor(() => expect(stops).toBeGreaterThan(before));
    await waitFor(() => expect(container.querySelector(".pa-talk")!.getAttribute("data-voice")).toBe("speaking"));
    expect(said).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Về với Annie" }));
    await waitFor(() => expect(said.at(-1)).toBe(GUIDES.again));
    expect(caption(container)).toBe(GUIDES.again);
  });

  it("phiên thật kết nối lâu: Annie bảo bé đợi, có tiếng; Annie nói thì thôi", async () => {
    vi.useFakeTimers();
    Object.defineProperty(session, "mode", { value: "live" });
    const set = (s: string) => act(() => (session as unknown as { setState(s: string): void }).setState(s));
    const { container } = open();
    await act(async () => void (await vi.advanceTimersByTimeAsync(10)));
    set("connecting");
    await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
    expect(said).not.toContain(GUIDES.hold);
    await act(async () => void (await vi.advanceTimersByTimeAsync(2000)));
    expect(said.at(-1)).toBe(GUIDES.hold);
    expect(caption(container)).toBe(GUIDES.hold);
    const before = stops;
    set("speaking");
    expect(stops).toBeGreaterThan(before);
  });

  it("mọi lời dặn đều có file thu sẵn", () => {
    expect(Object.values(GUIDES).flatMap(sentencesOf).filter((x) => !(x in manifest.clips))).toEqual([]);
  });
});
