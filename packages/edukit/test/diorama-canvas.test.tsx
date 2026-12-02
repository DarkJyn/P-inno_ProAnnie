// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { edukitLibrary } from "../src/library";
import { FocusStepProvider } from "../src/focus";
import { DioramaCanvas, DioramaLoadContext } from "../src/diorama/DioramaCanvas";
import { sceneAt, type SceneState } from "../src/diorama/state";
import { STEP_MS } from "../src/diorama/useDioramaStep";

const STEPS = [
  { label: "Mặt Trời sưởi ấm nước", picture: "sun", fx: ["sun_shine"] },
  { label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"] },
  { label: "Hơi nước gặp lạnh thành mây", picture: "cloud", fx: ["cloud_form"] },
  { label: "Mây nặng, mưa rơi", picture: "rain", fx: ["cloud_dark", "rain"] },
];
const RAIN = `root = Scene("Vì sao trời mưa?", [rain], "rain")
rain = Diorama("coast", [{label: "Mặt Trời sưởi ấm nước", picture: "sun", fx: ["sun_shine"]}, {label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"]}, {label: "Hơi nước gặp lạnh thành mây", picture: "cloud", fx: ["cloud_form"]}, {label: "Mây nặng, mưa rơi", picture: "rain", fx: ["cloud_dark", "rain"]}], true)`;

function fakeEngine() {
  const engine = {
    setState: vi.fn(),
    setStill: vi.fn(),
    setRunning: vi.fn(),
    setYaw: vi.fn(),
    setQuiz: vi.fn(),
    feedback: vi.fn(),
    pick: vi.fn((): string | null => null),
    dispose: vi.fn(),
  };
  let fail: () => void = () => {};
  const create = vi.fn((_canvas: HTMLCanvasElement, o: { onFail(): void }) => {
    fail = o.onFail;
    return engine;
  });
  const load = vi.fn(() => Promise.resolve({ createDioramaEngine: create }));
  return { engine, create, load, fail: () => fail() };
}
const lastState = (e: ReturnType<typeof fakeEngine>["engine"]) => e.setState.mock.calls.at(-1)![0] as SceneState;
const flush = () => act(async () => {});

let getContext: ReturnType<typeof vi.spyOn>;
const webgl = (on: boolean) => getContext.mockReturnValue((on ? {} : null) as never);

beforeEach(() => {
  getContext = vi.spyOn(HTMLCanvasElement.prototype, "getContext");
  webgl(true);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("DioramaCanvas", () => {
  // Phải chạy đầu tiên: canWebGL() nhớ kết quả "có" cho cả trang.
  it("không WebGL: gọi onFail, không nạp engine", async () => {
    webgl(false);
    const f = fakeEngine();
    const onFail = vi.fn();
    const onReady = vi.fn();
    render(<DioramaCanvas state={sceneAt("coast", STEPS, 1)} still={false} onFail={onFail} onReady={onReady} load={f.load} />);
    await flush();
    expect(onFail).toHaveBeenCalledTimes(1);
    expect(onReady).not.toHaveBeenCalled();
    expect(f.load).not.toHaveBeenCalled();
  });

  it("có WebGL: tạo engine, onReady, đẩy state và still đầu tiên", async () => {
    const f = fakeEngine();
    const onReady = vi.fn();
    const { container } = render(<DioramaCanvas state={sceneAt("coast", STEPS, 2)} still={true} onFail={vi.fn()} onReady={onReady} load={f.load} />);
    await flush();
    expect(f.create).toHaveBeenCalledTimes(1);
    expect(f.create.mock.calls[0]![0]).toBe(container.querySelector("canvas"));
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(lastState(f.engine).step).toBe(2);
    expect(f.engine.setStill).toHaveBeenLastCalledWith(true);
    expect(container.querySelector("canvas")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("state đổi → setState; still đổi → setStill; state giống hệt thì không gọi lại", async () => {
    const f = fakeEngine();
    const props = { onFail: vi.fn(), onReady: vi.fn(), load: f.load };
    const r = render(<DioramaCanvas state={sceneAt("coast", STEPS, 1)} still={false} {...props} />);
    await flush();
    const before = f.engine.setState.mock.calls.length;
    r.rerender(<DioramaCanvas state={sceneAt("coast", STEPS, 1)} still={false} {...props} />);
    expect(f.engine.setState.mock.calls.length).toBe(before);
    r.rerender(<DioramaCanvas state={sceneAt("coast", STEPS, 3)} still={false} {...props} />);
    expect(lastState(f.engine).active).toEqual(["cloud_form"]);
    r.rerender(<DioramaCanvas state={sceneAt("coast", STEPS, 3)} still={true} {...props} />);
    expect(f.engine.setStill).toHaveBeenLastCalledWith(true);
  });

  it("unmount trước khi import xong: không tạo engine", async () => {
    const f = fakeEngine();
    let finish: () => void = () => {};
    const load = vi.fn(() => new Promise<{ createDioramaEngine: typeof f.create }>((res) => (finish = () => res({ createDioramaEngine: f.create }))));
    const r = render(<DioramaCanvas state={sceneAt("coast", STEPS, 1)} still={false} onFail={vi.fn()} onReady={vi.fn()} load={load} />);
    r.unmount();
    finish();
    await flush();
    expect(f.create).not.toHaveBeenCalled();
  });

  it("unmount sau khi tạo: dispose đúng một lần", async () => {
    const f = fakeEngine();
    const r = render(<DioramaCanvas state={sceneAt("coast", STEPS, 1)} still={false} onFail={vi.fn()} onReady={vi.fn()} load={f.load} />);
    await flush();
    r.unmount();
    expect(f.engine.dispose).toHaveBeenCalledTimes(1);
  });

  it("engine ném lỗi khi tạo (WebGL hỏng): onFail, không onReady", async () => {
    const onFail = vi.fn();
    const onReady = vi.fn();
    const load = () =>
      Promise.resolve({
        createDioramaEngine: () => {
          throw new Error("no context");
        },
      });
    render(<DioramaCanvas state={sceneAt("coast", STEPS, 1)} still={false} onFail={onFail} onReady={onReady} load={load as never} />);
    await flush();
    expect(onFail).toHaveBeenCalledTimes(1);
    expect(onReady).not.toHaveBeenCalled();
  });

  it("kéo ngang thì xoay sa bàn (kẹp ±0.35 rad), thả ra thì về 0", async () => {
    const f = fakeEngine();
    const { container } = render(<DioramaCanvas state={sceneAt("coast", STEPS, 1)} still={false} onFail={vi.fn()} onReady={vi.fn()} load={f.load} />);
    await flush();
    const view = container.querySelector(".ek-dio-view")!;
    fireEvent.pointerDown(view, { clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(view, { clientX: 5000, pointerId: 1 });
    expect(f.engine.setYaw).toHaveBeenLastCalledWith(0.35);
    fireEvent.pointerUp(view, { clientX: 5000, pointerId: 1 });
    expect(f.engine.setYaw).toHaveBeenLastCalledWith(0);
  });
});

describe("Diorama với engine 3D", () => {
  const mount = (f: ReturnType<typeof fakeEngine>, focus: number | null) =>
    render(
      <DioramaLoadContext.Provider value={f.load}>
        <FocusStepProvider step={focus}>
          <Renderer response={RAIN} library={edukitLibrary} />
        </FocusStepProvider>
      </DioramaLoadContext.Provider>,
    );

  it("engine sẵn sàng: chuyển sang 3D, có hàng thẻ bước, diễn bước Annie đang nói", async () => {
    const f = fakeEngine();
    const { container } = mount(f, 2);
    await flush();
    expect(container.querySelector(".ek-dio")?.getAttribute("data-mode")).toBe("3d");
    expect(container.querySelectorAll("button.ek-dio-chip")).toHaveLength(4);
    expect(container.querySelector('.ek-dio-chip[aria-current="step"]')?.getAttribute("data-step")).toBe("2");
    expect(container.querySelector(".ek-tile")).toBeNull();
    // hàng thẻ bước nằm đè trong khung sa bàn, không chiếm thêm diện tích bên dưới
    expect(container.querySelector(".ek-dio-frame .ek-dio-view")).not.toBeNull();
    expect(container.querySelector(".ek-dio-frame .ek-dio-steps")).not.toBeNull();
    expect(lastState(f.engine)).toMatchObject({ step: 2, active: ["evaporate"], settled: ["sun_shine"] });
  });

  it("bấm thẻ bước 4 khi focus 2: diễn bước 4 một lần rồi về bước 2", async () => {
    const f = fakeEngine();
    const { container } = mount(f, 2);
    await flush();
    vi.useFakeTimers();
    fireEvent.click(container.querySelector('.ek-dio-chip[data-step="4"]')!);
    expect(lastState(f.engine).step).toBe(4);
    act(() => void vi.advanceTimersByTime(STEP_MS));
    expect(lastState(f.engine).step).toBe(2);
  });

  it("không có focus: state ĐẦU TIÊN engine nhận đã là bước 1 (không mở màn bằng cảnh mưa)", async () => {
    const f = fakeEngine();
    mount(f, null);
    await flush();
    expect((f.engine.setState.mock.calls[0]![0] as SceneState).step).toBe(1);
  });

  it("không có focus: tự diễn từ bước 1", async () => {
    const f = fakeEngine();
    mount(f, null);
    await flush();
    expect(lastState(f.engine).step).toBe(1);
  });

  it("engine báo hỏng (mất context): về bản 2D, vẫn nổi đúng bước focus", async () => {
    const f = fakeEngine();
    const { container } = mount(f, 3);
    await flush();
    act(() => f.fail());
    expect(container.querySelector(".ek-dio")?.getAttribute("data-mode")).toBe("2d");
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.querySelector('.ek-tile[data-state="active"]')?.getAttribute("data-step")).toBe("3");
  });

  describe("câu đố chạm vào vật", () => {
    const QUIZ = RAIN.replace(/true\)$/, 'true, {question: "Mây được tạo từ gì?", answer: "steam"})');
    const mountQuiz = (f: ReturnType<typeof fakeEngine>, onAction: (ev: unknown) => void) =>
      render(
        <DioramaLoadContext.Provider value={f.load}>
          <FocusStepProvider step={4}>
            <Renderer response={QUIZ} library={edukitLibrary} onAction={onAction} />
          </FocusStepProvider>
        </DioramaLoadContext.Provider>,
      );
    const tap = (view: Element) => {
      fireEvent.pointerDown(view, { clientX: 200, clientY: 150, pointerId: 1 });
      fireEvent.pointerUp(view, { clientX: 201, clientY: 150, pointerId: 1 });
    };

    it("engine được báo các vật chạm được ở bước cuối", async () => {
      const f = fakeEngine();
      mountQuiz(f, vi.fn());
      await flush();
      expect(f.engine.setQuiz).toHaveBeenLastCalledWith(["sun", "sea", "steam", "cloud"]);
    });

    it("chạm sai rồi đúng trong cảnh 3D: báo Annie, engine phản hồi, xong thì tắt vòng sáng", async () => {
      const f = fakeEngine();
      const onAction = vi.fn();
      const { container } = mountQuiz(f, onAction);
      await flush();
      const view = container.querySelector(".ek-dio-view")!;
      f.engine.pick.mockReturnValue("cloud");
      tap(view);
      expect(f.engine.feedback).toHaveBeenLastCalledWith("cloud", false);
      f.engine.pick.mockReturnValue("steam");
      tap(view);
      expect(f.engine.feedback).toHaveBeenLastCalledWith("steam", true);
      expect(onAction.mock.calls.map((c) => (c[0] as { params: unknown }).params)).toEqual([
        { choice: "Đám mây", correct: false },
        { choice: "Hơi nước", correct: true },
      ]);
      expect(f.engine.setQuiz).toHaveBeenLastCalledWith(null);
      expect(container.querySelector(".ek-dio")?.getAttribute("data-quiz")).toBe("solved");
    });

    it("kéo để xoay không bị tính là chạm", async () => {
      const f = fakeEngine();
      const onAction = vi.fn();
      const { container } = mountQuiz(f, onAction);
      await flush();
      const view = container.querySelector(".ek-dio-view")!;
      f.engine.pick.mockReturnValue("steam");
      fireEvent.pointerDown(view, { clientX: 100, clientY: 150, pointerId: 1 });
      fireEvent.pointerMove(view, { clientX: 180, clientY: 150, pointerId: 1 });
      fireEvent.pointerUp(view, { clientX: 180, clientY: 150, pointerId: 1 });
      expect(onAction).not.toHaveBeenCalled();
    });

    it("bàn phím / trình đọc màn hình: có nút ẩn cho từng vật", async () => {
      const f = fakeEngine();
      const onAction = vi.fn();
      const { container } = mountQuiz(f, onAction);
      await flush();
      fireEvent.click(container.querySelector('.ek-dio-frame button.ek-dio-pick[aria-label="Hơi nước"]')!);
      expect(onAction).toHaveBeenCalledTimes(1);
    });
  });
});
