// @vitest-environment jsdom
import "../app/dom-setup";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { TalkScreen } from "../../app/talk/TalkScreen";
import { MockLiveSession } from "@/voice/mockSession";
import { CONSENT_KEY } from "@/session/consent";
import { COMMON, lessonsFor } from "@/lessons";
import type { LessonCommand } from "@/lessons/command";
import type { EarHooks, LessonEar } from "@/lessons/ear";
import type { LessonVoice } from "@/lessons/voice";
import { football, star } from "./fixtures";
import { useLesson } from "@/lessons/useLesson";
import { ACTION_MS, SLOW } from "@/world/annieMoves";

// Coi như chưa có tiếng thu sẵn, để test được máy không có giọng Việt.
vi.mock("@/lessons/clips.json", () => ({ default: { voice: null, clips: {} } }));

/** Giọng giả: giữ onEnd để test tự quyết lúc Annie nói xong. */
class FakeVoice implements LessonVoice {
  said: string[] = [];
  ends: (() => void)[] = [];
  stops = 0;
  say(text: string, onEnd: () => void) {
    this.said.push(text);
    this.ends.push(onEnd);
  }
  stop() {
    this.stops++;
  }
  finish(i = this.ends.length - 1) {
    act(() => this.ends[i]!());
  }
}

const draft = { ...football, review: { status: "draft" as const } };
const run = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
let voice: FakeVoice;

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.setItem(CONSENT_KEY, "test");
  voice = new FakeVoice();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("useLesson", () => {
  const hook = (world = true) => renderHook(({ world }) => useLesson({ world, voice }), { initialProps: { world } });
  const toDemo = (r: ReturnType<typeof hook>) => {
    act(() => r.result.current.start(football));
    voice.finish();
    for (const _ of football.materials) {
      voice.finish();
      act(() => r.result.current.tap("star"));
    }
  };

  it("chào ở bài đầu, bài sau thì không", () => {
    const r = hook();
    act(() => r.result.current.start(football));
    expect(voice.said[0]).toBe(`${COMMON.hello} ${football.intro}`);
    act(() => r.result.current.start(star));
    expect(voice.said[1]).toBe(star.intro);
  });

  it("bước thân người → Annie 3D diễn; báo xong thì chờ bé", () => {
    const r = hook();
    toDemo(r);
    const move = r.result.current.move!;
    expect(move).toMatchObject({ action: "wait", slow: false });
    voice.finish();
    act(() => r.result.current.moveEnded(move.id));
    expect(r.result.current.state!.phase).toBe("waiting");
  });

  it("mất WebGL giữa lúc làm mẫu → bước vẫn đi tiếp", () => {
    const r = hook(true);
    toDemo(r);
    voice.finish();
    r.rerender({ world: false });
    run(ACTION_MS.wait);
    expect(r.result.current.state!.phase).toBe("waiting");
  });

  it("cảnh 3D không báo xong → tự chốt", () => {
    const r = hook(true);
    toDemo(r);
    voice.finish();
    run(ACTION_MS.wait * SLOW * 3);
    expect(r.result.current.state!.phase).toBe("waiting");
  });

  it("tab bị ẩn → đồng hồ im lặng dừng", () => {
    const r = hook(false);
    toDemo(r);
    voice.finish();
    run(ACTION_MS.wait);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    run(600_000);
    expect(r.result.current.state!.phase).toBe("waiting");
    hidden.mockReturnValue(false);
    run(9_000);
    expect(r.result.current.state!.phase).toBe("waiting");
    run(1_500);
    expect(voice.said.at(-1)).toBe(COMMON.waiting);
  });

  it("ngủ → Annie làm động tác ngủ", () => {
    const r = hook(false);
    toDemo(r);
    voice.finish();
    run(ACTION_MS.wait);
    for (let i = 0; i < 4; i++) {
      run(46_000);
      voice.finish();
      run(ACTION_MS.wait * SLOW);
    }
    expect(r.result.current.state!.phase).toBe("asleep");
    expect(r.result.current.move!.action).toBe("sleep");
  });

  it("tiếng của bài cũ kết thúc muộn không đẩy bài mới", () => {
    const r = hook();
    act(() => r.result.current.start(football));
    act(() => r.result.current.start(star));
    voice.finish(0);
    expect(r.result.current.state).toMatchObject({ phase: "intro" });
    expect(r.result.current.state!.lesson.id).toBe("star");
  });

  it("rời trang → tắt tiếng", () => {
    const r = hook();
    act(() => r.result.current.start(football));
    r.unmount();
    expect(voice.stops).toBeGreaterThan(0);
  });
});

describe("bé nói lệnh trong bài", () => {
  function fakeEar(ok = true) {
    const e = { hooks: null as EarHooks | null, token: null as string | null, closed: 0 };
    const ear: LessonEar = {
      open: async (h) => ((e.hooks = h), ok),
      listen: (t) => void (e.token = t),
      close: () => void e.closed++,
    };
    return { e, ear };
  }
  async function begin(ok = true) {
    const { e, ear } = fakeEar(ok);
    const r = renderHook(() => useLesson({ world: false, voice, ear }));
    await act(async () => r.result.current.start(star));
    const says = (cmd: LessonCommand, token = e.token!) => act(() => e.hooks!.onCommand(cmd, token));
    return { e, r, says };
  }

  it("chỉ nghe lúc Annie chờ; xong rồi / khó quá / làm lại = sao / tay / chạm Annie", async () => {
    const { e, r, says } = await begin();
    expect(voice.said[0]).toBe(`${COMMON.helloTalk} ${star.intro}`);
    expect(e.token).toBeNull();
    voice.finish();
    expect(e.token).toBeNull(); // Annie đang nói câu lấy đồ
    voice.finish();
    expect(e.token).toBe("material:0");
    says("done");
    expect(voice.said.at(-1)).toBe(star.steps[0]!.say);
    expect(e.token).toBeNull();
    voice.finish();
    expect(e.token).toBe("step:0");
    says("help");
    expect(voice.said.at(-1)).toBe(star.steps[0]!.hints[0]);
    voice.finish();
    act(() => r.result.current.moveEnded(r.result.current.demo?.cue ?? r.result.current.state!.cue));
    says("again");
    expect(voice.said.at(-1)).toBe(star.steps[0]!.say);
  });

  it("không phải lệnh, hoặc câu trả lời về muộn khi đã sang bước → không làm gì", async () => {
    const { says } = await begin();
    voice.finish();
    voice.finish();
    says("none");
    says("done", "step:4");
    expect(voice.said.at(-1)).toBe(star.materials[0]!.say);
  });

  it("mic bị chặn → vẫn mở bài, dặn bé chạm", async () => {
    const { e } = await begin(false);
    expect(voice.said[0]).toBe(`${COMMON.hello} ${star.intro}`);
    voice.finish();
    voice.finish();
    expect(e.token).toBeNull();
  });

  it("hết bài và rời trang → đóng mic", async () => {
    const { e, r } = await begin();
    act(() => r.result.current.tap("home"));
    voice.finish();
    expect(r.result.current.state).toBeNull();
    expect(e.closed).toBe(1);
    r.unmount();
    expect(e.closed).toBe(2);
  });
});

describe("/talk có bài làm cùng Annie", () => {
  async function open(lessons = [star, football]) {
    const session = new MockLiveSession({ speech: null, thinkMs: 20, stepMs: 60 });
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const stop = vi.spyOn(session, "stop");
    const startMic = vi.spyOn(session, "start");
    const sendText = vi.spyOn(session, "sendText");
    const ui = render(<TalkScreen forceMock createSession={async () => session} lessons={lessons} lessonVoice={voice} />);
    await act(async () => {});
    return { ...ui, fetchSpy, stop, startMic, sendText };
  }

  it("chạm thẻ bài → dừng phiên giọng nói, không mở mic, không gọi mạng; xong bài về màn chào", async () => {
    const t = await open();
    fireEvent.click(screen.getByRole("button", { name: "Làm cùng Annie: Đá bóng" }));
    expect(t.stop).toHaveBeenCalled();
    expect(t.container.querySelector(".pa-talk")!.getAttribute("data-scene")).toBe("lesson"); // jsdom không có 3D → tranh trên bảng
    voice.finish();
    for (const m of football.materials) {
      expect(voice.said.at(-1)).toBe(m.say);
      voice.finish();
      fireEvent.click(screen.getByRole("button", { name: "Xong rồi" }));
    }
    for (const step of football.steps) {
      expect(voice.said.at(-1)).toBe(step.say);
      voice.finish();
      run(4_000);
      fireEvent.click(screen.getByRole("button", { name: "Xong rồi" }));
      expect(voice.said.at(-1)).toBe(step.praise);
      voice.finish();
    }
    expect(voice.said.at(-1)).toBe(football.ending);
    voice.finish();
    voice.finish();
    expect(t.container.querySelector(".pa-talk")!.getAttribute("data-scene")).toBe("hero");
    expect(screen.queryByRole("button", { name: "Xong rồi" })).toBeNull();
    expect(t.startMic).not.toHaveBeenCalled();
    expect(t.sendText).not.toHaveBeenCalled();
    expect(t.fetchSpy).not.toHaveBeenCalled();
  });

  it("bài gấp giấy hiện trên bảng hình; tay = giúp; không có nút mic trong bài", async () => {
    const t = await open();
    fireEvent.click(screen.getByRole("button", { name: "Làm cùng Annie: Gấp ngôi sao" }));
    expect(t.container.querySelector(".pa-talk")!.getAttribute("data-scene")).toBe("lesson");
    voice.finish();
    voice.finish();
    fireEvent.click(screen.getByRole("button", { name: "Xong rồi" }));
    voice.finish();
    expect(t.container.querySelector(".pa-lesson .ht-stage")).not.toBeNull();
    expect(t.container.querySelector(".dk-cup")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Giúp bé" }));
    expect(voice.said.at(-1)).toBe(star.steps[0]!.hints[0]);
  });

  it("chạm bất kỳ đâu trên bảng = xong; chưa nghe hết hướng dẫn thì chưa tính", async () => {
    const t = await open();
    fireEvent.click(screen.getByRole("button", { name: "Làm cùng Annie: Gấp ngôi sao" }));
    voice.finish();
    fireEvent.click(t.container.querySelector(".pa-lesson")!);
    expect(voice.said.at(-1)).toBe(star.materials[0]!.say);
    voice.finish();
    fireEvent.click(t.container.querySelector(".pa-lesson")!);
    expect(voice.said.at(-1)).toBe(star.steps[0]!.say);
  });

  it("nút nhà → Annie chào rồi về màn chào", async () => {
    const t = await open();
    fireEvent.click(screen.getByRole("button", { name: "Làm cùng Annie: Đá bóng" }));
    fireEvent.click(screen.getByRole("button", { name: "Về với Annie" }));
    expect(voice.said.at(-1)).toBe(COMMON.bye);
    voice.finish();
    expect(t.container.querySelector(".pa-talk")!.getAttribute("data-scene")).toBe("hero");
  });

  it("production mà máy không có tiếng Việt → không mời bài (bé không đọc được chữ)", async () => {
    const session = new MockLiveSession({ speech: null });
    render(<TalkScreen forceMock createSession={async () => session} requireVoice />);
    await act(async () => {});
    expect(screen.queryByRole("button", { name: /Làm cùng Annie/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Hỏi: Vì sao trời mưa?" })).toBeTruthy();
  });

  it("bản production không có bài nháp; bản dev ghi rõ là nháp", async () => {
    // Tiếng thu sẵn đang bị giả là trống nên không lọc bằng lessonsFor(true) (xem clips.test.ts).
    const done = lessonsFor(false).filter((l) => l.review.status !== "draft");
    await open(done);
    expect(screen.getAllByRole("button", { name: /Làm cùng Annie/ })).toHaveLength(done.length);
    expect(document.querySelector(".pa-draft")).toBeNull();
    cleanup();
    await open([draft]);
    expect(screen.getByRole("button", { name: /Đá bóng/ }).textContent).toMatch(/Nháp/);
  });
});
