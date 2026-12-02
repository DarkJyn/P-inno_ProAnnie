// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { edukitLibrary } from "../src/library";
import { FocusStepProvider } from "../src/focus";
import { DioramaSteps } from "../src/components/Diorama";
import { END_HOLD_MS, STEP_MS, useDioramaStep } from "../src/diorama/useDioramaStep";

afterEach(cleanup);

const STEPS = `[{label: "Mặt Trời sưởi ấm nước", picture: "sun", fx: ["sun_shine"]}, {label: "Hơi nước bay lên", picture: "steam", fx: ["evaporate"]}, {label: "Hơi nước gặp lạnh thành mây", picture: "cloud", fx: ["cloud_form"]}, {label: "Mây nặng, mưa rơi", picture: "rain", fx: ["cloud_dark", "rain"]}]`;
const RAIN = `root = Scene("Vì sao trời mưa?", [rain], "rain")
rain = Diorama("coast", ${STEPS}, true)`;

const renderErrors = (onError: ReturnType<typeof vi.fn>) =>
  onError.mock.calls.flatMap((c) => c[0]).filter((e: { code: string }) => e.code === "render-error");

describe("Diorama (jsdom, không WebGL)", () => {
  it("bản 2D đủ 4 bước, dạng vòng vì loop", () => {
    const { container } = render(<Renderer response={RAIN} library={edukitLibrary} />);
    const dio = container.querySelector('[data-ek="diorama"] .ek-dio');
    expect(dio?.getAttribute("data-mode")).toBe("2d");
    expect(dio?.getAttribute("data-place")).toBe("coast");
    expect(container.querySelectorAll(".ek-tile")).toHaveLength(4);
    expect(container.querySelector("[data-arrow]")).not.toBeNull();
  });

  it("không loop: bản 2D dạng hàng bước, không có mũi tên vòng", () => {
    const { container } = render(<Renderer response={`root = Scene("X", [d])\nd = Diorama("coast", ${STEPS})`} library={edukitLibrary} />);
    expect(container.querySelectorAll(".ek-tile")).toHaveLength(4);
    expect(container.querySelector("[data-arrow]")).toBeNull();
  });

  it("focus_step làm nổi đúng bước", () => {
    const { container } = render(
      <FocusStepProvider step={2}>
        <Renderer response={RAIN} library={edukitLibrary} />
      </FocusStepProvider>,
    );
    expect(container.querySelector('.ek-tile[data-state="active"]')?.getAttribute("data-step")).toBe("2");
  });

  it("khóa lạ và dữ liệu méo không gây lỗi render", () => {
    const onError = vi.fn();
    const { container } = render(
      <Renderer response={`root = Scene("X", [d])\nd = Diorama("mars", [{label: "Một", fx: "teleport"}])`} library={edukitLibrary} onError={onError} />,
    );
    expect(renderErrors(onError)).toEqual([]);
    expect(container.querySelectorAll(".ek-tile")).toHaveLength(1);
  });

  for (const frac of [0.2, 0.4, 0.6, 0.8]) {
    it(`cắt ở ${frac * 100}%: không ném lỗi`, () => {
      expect(() =>
        render(<Renderer response={RAIN.slice(0, Math.floor(RAIN.length * frac))} library={edukitLibrary} isStreaming />),
      ).not.toThrow();
    });
  }

  it("hơn 6 bước thì chỉ vẽ 6", () => {
    const eight = Array.from({ length: 8 }, (_, i) => `{label: "Bước ${i + 1}", picture: "sun"}`).join(", ");
    const { container } = render(<Renderer response={`root = Scene("X", [d])\nd = Diorama("coast", [${eight}])`} library={edukitLibrary} />);
    expect(container.querySelectorAll(".ek-tile")).toHaveLength(6);
  });
});

describe("Diorama: câu đố chạm vào vật (bản 2D khi không có WebGL)", () => {
  const QUIZ = `root = Scene("Vì sao trời mưa?", [rain], "rain")
rain = Diorama("coast", ${STEPS}, true, {question: "Mây được tạo từ gì?", answer: "steam"})`;
  const answers = (onAction: ReturnType<typeof vi.fn>) => onAction.mock.calls.map((c) => (c[0] as { params: unknown }).params);

  it("hiện các thẻ hình không chữ + nút nghe câu hỏi", () => {
    const { container } = render(<Renderer response={QUIZ} library={edukitLibrary} />);
    const quiz = container.querySelector('[data-ek="diorama"] .ek-dio-quiz')!;
    const labels = [...quiz.querySelectorAll("button.ek-dio-pick")].map((b) => b.getAttribute("aria-label"));
    expect(labels).toEqual(["Mặt Trời", "Biển", "Hơi nước", "Đám mây"]);
    for (const b of quiz.querySelectorAll("button.ek-dio-pick")) expect(b.textContent).toBe("");
    expect(quiz.querySelector('button[aria-label="Nghe câu hỏi"]')).not.toBeNull();
    expect(quiz.textContent).not.toContain("Mây được tạo từ gì?");
  });

  it("chạm sai rồi chạm đúng: báo về đúng dạng sự kiện của Quiz, xong thì khóa", () => {
    const onAction = vi.fn();
    const { container } = render(<Renderer response={QUIZ} library={edukitLibrary} onAction={onAction} />);
    const pick = (name: string) => fireEvent.click(container.querySelector(`button.ek-dio-pick[aria-label="${name}"]`)!);
    pick("Mặt Trời");
    pick("Mặt Trời"); // chạm lại đáp án sai: không báo lặp
    pick("Hơi nước");
    pick("Biển"); // đã giải xong: bỏ qua
    expect(answers(onAction)).toEqual([
      { choice: "Mặt Trời", correct: false },
      { choice: "Hơi nước", correct: true },
    ]);
    expect(container.querySelector(".ek-dio")?.getAttribute("data-quiz")).toBe("solved");
    expect(container.querySelector('button.ek-dio-pick[aria-label="Mặt Trời"]')?.getAttribute("data-result")).toBe("wrong");
    expect(container.querySelector('button.ek-dio-pick[aria-label="Hơi nước"]')?.getAttribute("data-result")).toBe("correct");
  });

  it("đang stream thì chưa chạm được", () => {
    const onAction = vi.fn();
    const { container } = render(<Renderer response={QUIZ} library={edukitLibrary} onAction={onAction} isStreaming />);
    const b = container.querySelector('button.ek-dio-pick[aria-label="Hơi nước"]') as HTMLButtonElement | null;
    if (b) {
      expect(b.disabled).toBe(true);
      fireEvent.click(b);
    }
    expect(onAction).not.toHaveBeenCalled();
  });

  it("đáp án không phải vật trong cảnh → không có câu đố, không lỗi", () => {
    const { container } = render(
      <Renderer response={`root = Scene("X", [d])\nd = Diorama("coast", ${STEPS}, true, {question: "Gì?", answer: "dragon"})`} library={edukitLibrary} />,
    );
    expect(container.querySelector(".ek-dio-quiz")).toBeNull();
    expect(container.querySelectorAll(".ek-tile")).toHaveLength(4);
  });
});

describe("DioramaSteps (hàng thẻ bước của chế độ 3D)", () => {
  const steps = [
    { label: "Mặt Trời sưởi ấm nước", picture: "sun" },
    { label: "Hơi nước bay lên", picture: "steam" },
  ];

  it("đánh dấu bước đang diễn và gọi onPick khi bấm", () => {
    const onPick = vi.fn();
    const { container } = render(<DioramaSteps steps={steps} step={2} onPick={onPick} />);
    const chips = container.querySelectorAll("button.ek-dio-chip");
    expect(chips).toHaveLength(2);
    expect(chips[0]!.getAttribute("aria-current")).toBeNull();
    expect(chips[1]!.getAttribute("aria-current")).toBe("step");
    // bé chưa đọc được: thẻ chỉ có số + hình, chữ nằm trong nhãn cho trình đọc màn hình
    expect(chips[1]!.getAttribute("aria-label")).toBe("Bước 2: Hơi nước bay lên");
    expect(chips[1]!.textContent).toBe("2");
    fireEvent.click(chips[0]!);
    expect(onPick).toHaveBeenCalledWith(1);
  });
});

describe("useDioramaStep", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  type P = { count: number; focus: number | null; loop: boolean; enabled: boolean };
  const hook = (p: P) => renderHook((props: P) => useDioramaStep(props), { initialProps: p });
  const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  it("tự chạy 1→2→3 rồi nối vòng", () => {
    const h = hook({ count: 3, focus: null, loop: true, enabled: true });
    expect(h.result.current.step).toBe(1);
    tick(STEP_MS);
    expect(h.result.current.step).toBe(2);
    tick(STEP_MS);
    expect(h.result.current.step).toBe(3);
    tick(STEP_MS);
    expect(h.result.current.step).toBe(1);
  });

  it("không loop: dừng thêm 2 giây ở bước cuối", () => {
    const h = hook({ count: 2, focus: null, loop: false, enabled: true });
    tick(STEP_MS);
    expect(h.result.current.step).toBe(2);
    tick(STEP_MS);
    expect(h.result.current.step).toBe(2);
    tick(END_HOLD_MS);
    expect(h.result.current.step).toBe(1);
  });

  it("focus thắng, kẹp theo count", () => {
    const h = hook({ count: 4, focus: 9, loop: true, enabled: true });
    expect(h.result.current.step).toBe(4);
    tick(STEP_MS * 3);
    expect(h.result.current.step).toBe(4);
  });

  it("replay khi có focus: diễn một lần rồi về focus", () => {
    const h = hook({ count: 4, focus: 2, loop: true, enabled: true });
    act(() => h.result.current.replay(4));
    expect(h.result.current.step).toBe(4);
    tick(STEP_MS);
    expect(h.result.current.step).toBe(2);
  });

  it("focus mới hủy replay", () => {
    const h = hook({ count: 4, focus: 2, loop: true, enabled: true });
    act(() => h.result.current.replay(4));
    h.rerender({ count: 4, focus: 3, loop: true, enabled: true });
    expect(h.result.current.step).toBe(3);
  });

  it("replay khi không có focus: tự chạy tiếp từ bước vừa chạm", () => {
    const h = hook({ count: 4, focus: null, loop: true, enabled: true });
    act(() => h.result.current.replay(3));
    expect(h.result.current.step).toBe(3);
    tick(STEP_MS);
    expect(h.result.current.step).toBe(4);
  });

  it("enabled=false: đứng ở bước cuối, không tự chạy", () => {
    const h = hook({ count: 4, focus: null, loop: true, enabled: false });
    expect(h.result.current.step).toBe(4);
    tick(20000);
    expect(h.result.current.step).toBe(4);
  });

  it("count tăng khi stream không về lại bước 1", () => {
    const h = hook({ count: 2, focus: null, loop: true, enabled: true });
    tick(STEP_MS);
    expect(h.result.current.step).toBe(2);
    h.rerender({ count: 3, focus: null, loop: true, enabled: true });
    expect(h.result.current.step).toBe(2);
  });

  it("count = 0 thì step = 0", () => {
    expect(hook({ count: 0, focus: null, loop: true, enabled: true }).result.current.step).toBe(0);
  });
});
