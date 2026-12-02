// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { VISUAL_KINDS, quizResultMessage } from "@proannie/contracts";
import { edukitLibrary } from "../src/library";
import { edukitFixtures } from "../src/fixtures";
import { PROMPT_EXTRA_EXAMPLES } from "../src/prompt";
import { FocusStepProvider } from "../src/focus";
import { isQuizAnswerEvent } from "../src/components/Quiz";

afterEach(cleanup);

describe("Renderer renders every fixture", () => {
  for (const kind of VISUAL_KINDS) {
    it(kind, () => {
      const onError = vi.fn();
      const { container } = render(<Renderer response={edukitFixtures[kind]} library={edukitLibrary} onError={onError} />);
      expect(container.querySelector('[data-ek="scene"]')).not.toBeNull();
      // câu đố là thẻ Quiz, hoặc nằm ngay trong sa bàn Diorama (chạm vào vật)
      expect(container.querySelector("[data-ek='quiz'], .ek-dio-quiz")).not.toBeNull();
      const renderErrors = onError.mock.calls.flatMap((c) => c[0]).filter((e: { code: string }) => e.code === "render-error");
      expect(renderErrors).toEqual([]);
    });

    for (const frac of [0.25, 0.5, 0.75]) {
      it(`${kind} truncated at ${frac * 100}% renders without crashing`, () => {
        const src = edukitFixtures[kind];
        expect(() =>
          render(<Renderer response={src.slice(0, Math.floor(src.length * frac))} library={edukitLibrary} isStreaming />),
        ).not.toThrow();
      });
    }
  }
});

describe("Quiz", () => {
  it("click → onAction with choice and correct flag (wrong then right)", () => {
    const onAction = vi.fn();
    render(<Renderer response={edukitFixtures.counting} library={edukitLibrary} onAction={onAction} />);
    fireEvent.click(screen.getByRole("button", { name: /^4/ }));
    expect(onAction).toHaveBeenCalledTimes(1);
    const wrong = onAction.mock.calls[0][0];
    expect(wrong).toMatchObject({
      type: "continue_conversation",
      params: { choice: "4", correct: false },
      humanFriendlyMessage: quizResultMessage("4", false),
    });
    expect(isQuizAnswerEvent(wrong)).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: /^5/ }));
    expect(onAction).toHaveBeenCalledTimes(2);
    expect(onAction.mock.calls[1][0]).toMatchObject({ params: { choice: "5", correct: true }, humanFriendlyMessage: "[Bé chọn: 5 — đúng]" });

    // đã đúng → khoá, không phát thêm
    fireEvent.click(screen.getByRole("button", { name: /^6/ }));
    expect(onAction).toHaveBeenCalledTimes(2);
  });

  it("object choices with pictures report the label", () => {
    const onAction = vi.fn();
    render(<Renderer response={edukitFixtures.cycle} library={edukitLibrary} onAction={onAction} />);
    fireEvent.click(screen.getByRole("button", { name: /^Hơi nước/ }));
    expect(onAction.mock.calls[0][0].params).toEqual({ choice: "Hơi nước", correct: true });
  });

  it("disabled while streaming", () => {
    const onAction = vi.fn();
    render(<Renderer response={edukitFixtures.counting} library={edukitLibrary} onAction={onAction} isStreaming />);
    fireEvent.click(screen.getByRole("button", { name: /^5/ }));
    expect(onAction).not.toHaveBeenCalled();
  });
});

describe("focus step", () => {
  it("highlights the focused step in ProcessSteps and updates on change", () => {
    const ui = (step: number | null) => (
      <FocusStepProvider step={step}>
        <Renderer response={edukitFixtures.process_steps} library={edukitLibrary} />
      </FocusStepProvider>
    );
    const { container, rerender } = render(ui(2));
    const state = (n: number) => container.querySelector(`[data-ek="process_steps"] [data-step="${n}"]`)?.getAttribute("data-state");
    expect(state(2)).toBe("active");
    expect(state(1)).toBe("dim");
    rerender(ui(null));
    expect(state(2)).toBe("normal");
    rerender(ui(4));
    expect(state(4)).toBe("active");
  });

  it("Cycle and Timeline react to focus", () => {
    const { container } = render(
      <FocusStepProvider step={3}>
        <Renderer response={PROMPT_EXTRA_EXAMPLES[0]!} library={edukitLibrary} />
        <Renderer response={edukitFixtures.timeline} library={edukitLibrary} />
      </FocusStepProvider>,
    );
    expect(container.querySelector('[data-ek="cycle"] [data-step="3"]')?.getAttribute("data-state")).toBe("active");
    expect(container.querySelector('[data-ek="timeline"] [data-step="3"]')?.getAttribute("data-state")).toBe("active");
  });

  it("NumberLine hop n is active", () => {
    const { container } = render(
      <FocusStepProvider step={2}>
        <Renderer response={edukitFixtures.number_line} library={edukitLibrary} />
      </FocusStepProvider>,
    );
    const hops = container.querySelectorAll('[data-ek="number_line"] path[data-step]');
    expect(hops).toHaveLength(3);
    expect(hops[1].getAttribute("data-state")).toBe("active");
    expect(hops[2].getAttribute("data-state")).toBe("dim");
  });
});

describe("interactions", () => {
  it("CountingObjects: tap to count", () => {
    const { container } = render(<Renderer response={edukitFixtures.counting} library={edukitLibrary} />);
    const items = screen.getAllByRole("button", { name: "Chạm để đếm" });
    expect(items).toHaveLength(5);
    fireEvent.click(items[0]);
    fireEvent.click(items[1]);
    expect(container.querySelector("[data-ek-counted]")?.getAttribute("data-ek-counted")).toBe("2");
  });

  it("CountingObjects subtraction crosses out items", () => {
    const { container } = render(
      <Renderer response={`root = Scene("Bớt đi", [c])\nc = CountingObjects("apple", [5, 2], "-")`} library={edukitLibrary} />,
    );
    expect(container.querySelectorAll(".ek-crossed")).toHaveLength(2);
    expect(container.querySelector("[data-ek-equation]")?.textContent).toBe("5 - 2 = 3");
  });

  it("EqualGroups uses the Vietnamese multiplication order", () => {
    const { container } = render(
      <Renderer response={`root = Scene("Nhân", [g])\ng = EqualGroups(3, 2, "orange")`} library={edukitLibrary} />,
    );
    expect(container.querySelectorAll("[data-ek-group]")).toHaveLength(3);
    expect(container.querySelector("[data-ek-equation]")?.textContent).toBe("2 × 3 = 6");
  });

  it("ClockFace shows the time in Vietnamese and can be moved by keyboard when interactive", () => {
    const { container } = render(
      <Renderer response={`root = Scene("Giờ", [c])\nc = ClockFace(3, 30, "Đọc giờ", true)`} library={edukitLibrary} />,
    );
    expect(container.querySelector("[data-ek-time]")?.textContent).toBe("3 giờ rưỡi");
    const slider = screen.getByRole("slider");
    act(() => {
      fireEvent.keyDown(slider, { key: "ArrowRight" });
    });
    expect(container.querySelector("[data-ek-time]")?.textContent).toBe("3 giờ 35 phút");
  });

  it("ShapeSet: tap selects", () => {
    render(<Renderer response={edukitFixtures.shapes} library={edukitLibrary} />);
    const tri = screen.getAllByRole("button", { name: "Hình tam giác" })[0];
    fireEvent.click(tri);
    expect(tri.getAttribute("aria-pressed")).toBe("true");
  });

  it("Picture with an unknown key renders the question mark", () => {
    const { container } = render(
      <Renderer response={`root = Scene("Hình lạ", [p])\np = Picture("zzz-unknown", "Không biết")`} library={edukitLibrary} />,
    );
    expect(container.querySelector('[data-picture="unknown"]')).not.toBeNull();
  });

  it("touch targets are at least 64px (CSS)", async () => {
    const { EDUKIT_CSS } = await import("../src/components/shared");
    expect(EDUKIT_CSS).toContain("--ek-touch:64px");
    expect(EDUKIT_CSS).toContain("prefers-reduced-motion:reduce");
  });
});
