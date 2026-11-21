// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { quizResultMessage } from "@proannie/contracts";
import { edukitLibrary } from "../src/library";
import { edukitPrompt } from "../src/prompt";
import { isQuizAnswerEvent } from "../src/components/Quiz";

afterEach(cleanup);

const scene = (line: string) => `root = Scene("T", [x])\nx = ${line}`;
const item = (i: number) => `{label: "B${i}", picture: "star"}`;
const items = (n: number) => `[${Array.from({ length: n }, (_, i) => item(i + 1)).join(", ")}]`;

describe("#5 Quiz whose answer matches no choice (open question)", () => {
  const src = scene(`Quiz("Bé thích con gì?", ["Mèo", "Chó", "Cá"], "Con voi")`);

  it("tap → neutral highlight, action with correct=null and [Bé chọn: X]", () => {
    const onAction = vi.fn();
    const { container } = render(<Renderer response={src} library={edukitLibrary} onAction={onAction} />);
    fireEvent.click(screen.getByRole("button", { name: /^Chó/ }));
    expect(onAction).toHaveBeenCalledTimes(1);
    const ev = onAction.mock.calls[0][0];
    expect(ev).toMatchObject({ type: "continue_conversation", params: { choice: "Chó", correct: null }, humanFriendlyMessage: "[Bé chọn: Chó]" });
    expect(isQuizAnswerEvent(ev)).toBe(true);
    const btn = container.querySelector('[data-ek-choice="Chó"]')!;
    expect(btn.getAttribute("data-result")).toBe("picked");
    expect(container.querySelector('[data-result="wrong"]')).toBeNull();
    expect(container.querySelector('[data-result="correct"]')).toBeNull();
    // một lựa chọn là đủ — không phát lặp
    fireEvent.click(screen.getByRole("button", { name: /^Mèo/ }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("normalizes answer (case, spaces, NFC) — still graded when it matches", () => {
    const onAction = vi.fn();
    const decomposed = "Hơi nước".normalize("NFD").toUpperCase();
    render(
      <Renderer
        response={scene(`Quiz("Mây từ gì?", [{label: "Hơi nước", picture: "steam"}, "Khói"], "  ${decomposed} ")`)}
        library={edukitLibrary}
        onAction={onAction}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^Khói/ }));
    expect(onAction.mock.calls[0][0]).toMatchObject({ params: { choice: "Khói", correct: false }, humanFriendlyMessage: quizResultMessage("Khói", false) });
  });

  it("isQuizAnswerEvent rejects other correct values", () => {
    expect(isQuizAnswerEvent({ type: "continue_conversation", params: { choice: "a", correct: "x" } })).toBe(false);
    expect(isQuizAnswerEvent({ type: "continue_conversation", params: { choice: "a", correct: null } })).toBe(true);
  });

  it("open question is still disabled while streaming", () => {
    const onAction = vi.fn();
    render(<Renderer response={src} library={edukitLibrary} onAction={onAction} isStreaming />);
    fireEvent.click(screen.getByRole("button", { name: /^Chó/ }));
    expect(onAction).not.toHaveBeenCalled();
  });
});

describe("#8 CountingObjects equation", () => {
  const eq = (src: string) => render(<Renderer response={scene(src)} library={edukitLibrary} />).container.querySelector("[data-ek-equation]")?.textContent;

  it('"+" uses all groups', () => {
    expect(eq(`CountingObjects("apple", [2, 3, 4], "+")`)).toBe("2 + 3 + 4 = 9");
  });
  it('"-" clamps the taken-away number to the start', () => {
    expect(eq(`CountingObjects("apple", [5, 7], "-")`)).toBe("5 - 5 = 0");
  });
  it('"-" uses only the first two groups', () => {
    const { container } = render(<Renderer response={scene(`CountingObjects("apple", [5, 2, 3], "-")`)} library={edukitLibrary} />);
    expect(container.querySelector("[data-ek-equation]")?.textContent).toBe("5 - 2 = 3");
    expect(container.querySelectorAll("[data-ek='counting'] button")).toHaveLength(5);
  });
  it("prompt says subtraction uses 2 groups", () => {
    expect(edukitPrompt()).toMatch(/subtraction uses only the first 2 groups/i);
  });
});

describe("#20 caps", () => {
  it("Cycle ≤ 6 steps", () => {
    const { container } = render(<Renderer response={scene(`Cycle(${items(10)})`)} library={edukitLibrary} />);
    expect(container.querySelectorAll('[data-ek="cycle"] .ek-step')).toHaveLength(6);
  });
  it("Timeline ≤ 8 events", () => {
    const { container } = render(<Renderer response={scene(`Timeline(${items(15)})`)} library={edukitLibrary} />);
    expect(container.querySelectorAll('[data-ek="timeline"] li[data-step]')).toHaveLength(8);
  });
  it("LabeledScene ≤ 8 labels", () => {
    const { container } = render(<Renderer response={scene(`LabeledScene("tree", ${items(12)})`)} library={edukitLibrary} />);
    expect(container.querySelectorAll("[data-ek-tag]")).toHaveLength(8);
  });
  it("Quiz ≤ 4 choices", () => {
    const { container } = render(<Renderer response={scene(`Quiz("?", ["1","2","3","4","5","6"], "1")`)} library={edukitLibrary} />);
    expect(container.querySelectorAll("[data-ek-choice]")).toHaveLength(4);
  });
  it("CountingObjects ≤ 4 groups, ≤ 20 per group", () => {
    const { container } = render(<Renderer response={scene(`CountingObjects("apple", [50, 1, 1, 1, 1, 1])`)} library={edukitLibrary} />);
    const groups = container.querySelectorAll("[data-ek='counting'] .ek-group");
    expect(groups).toHaveLength(4);
    expect(groups[0].querySelectorAll("button")).toHaveLength(20);
  });
  it("EqualGroups ≤ 10 × 10", () => {
    const { container } = render(<Renderer response={scene(`EqualGroups(50, 99, "star")`)} library={edukitLibrary} />);
    const plates = container.querySelectorAll("[data-ek-group]");
    expect(plates).toHaveLength(10);
    expect(plates[0].querySelectorAll("[data-picture]")).toHaveLength(10);
  });
  it("NumberLine draws ≤ ~20 ticks for big spans", () => {
    const { container } = render(<Renderer response={scene(`NumberLine(0, 100, 37, 3)`)} library={edukitLibrary} />);
    const ticks = container.querySelectorAll("[data-ek-tick]");
    expect(ticks.length).toBeGreaterThan(0);
    expect(ticks.length).toBeLessThanOrEqual(22);
    // vị trí ếch xuất phát & đích vẫn có nhãn
    const labels = Array.from(container.querySelectorAll("[data-ek='number_line'] text")).map((t) => t.textContent);
    expect(labels).toContain("37");
    expect(labels).toContain("40");
  });
  it("NumberLine small spans keep every tick", () => {
    const { container } = render(<Renderer response={scene(`NumberLine(0, 10, 5, 3)`)} library={edukitLibrary} />);
    expect(container.querySelectorAll("[data-ek-tick]")).toHaveLength(11);
  });
});

describe("#20 ClockFace drag ends on pointercancel / lostpointercapture", () => {
  const setup = () => {
    render(<Renderer response={scene(`ClockFace(7, 0, "Giờ", true)`)} library={edukitLibrary} />);
    return screen.getByRole("slider");
  };
  for (const end of ["pointerCancel", "lostPointerCapture"] as const) {
    it(end, () => {
      const s = setup();
      act(() => {
        fireEvent.pointerDown(s, { clientX: 0, clientY: -10, pointerId: 1 });
        fireEvent.pointerMove(s, { clientX: 10, clientY: 0, pointerId: 1 });
      });
      expect(s.getAttribute("aria-valuenow")).toBe("15");
      act(() => {
        fireEvent[end](s, { pointerId: 1 });
        fireEvent.pointerMove(s, { clientX: 0, clientY: 10, pointerId: 1 });
      });
      expect(s.getAttribute("aria-valuenow")).toBe("15");
    });
  }
});
