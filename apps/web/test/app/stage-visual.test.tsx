// @vitest-environment jsdom
import "./dom-setup";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { VisualStage } from "@/stage/VisualStage";
import type { IllustrationState } from "@/stage/useIllustration";

afterEach(cleanup);

const quiz = (q: string, answer: string) =>
  `root = Scene("${q}", [quiz])\nquiz = Quiz("${q}", ["1", "2", "3"], "${answer}", "count")`;

const ill = (text: string, seq: number, extra: Partial<IllustrationState> = {}): IllustrationState => ({
  text,
  seq,
  isStreaming: false,
  error: null,
  retry: () => {},
  ...extra,
});

describe("VisualStage", () => {
  it("#1 hình mới (seq mới) cùng dạng → Quiz mới chưa trả lời, bấm được", () => {
    const onAction = vi.fn();
    const { container, rerender } = render(<VisualStage illustration={ill(quiz("Câu A", "2"), 1)} focusStep={null} onAction={onAction} />);
    fireEvent.click(screen.getByRole("button", { name: /^2/ }));
    expect(onAction).toHaveBeenLastCalledWith(expect.objectContaining({ params: { choice: "2", correct: true } }));
    expect(container.querySelector('[data-result="correct"]')).not.toBeNull();

    rerender(<VisualStage illustration={ill(quiz("Câu B", "3"), 2)} focusStep={null} onAction={onAction} />);
    expect(container.querySelector("[data-result]")).toBeNull();
    expect(container.querySelector("[data-ek-solved]")).toBeNull();
    const btn = screen.getByRole("button", { name: /^3/ }) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    fireEvent.click(btn);
    expect(onAction).toHaveBeenLastCalledWith(expect.objectContaining({ params: { choice: "3", correct: true } }));
  });

  it("Quiz vẫn khoá khi isStreaming", () => {
    const onAction = vi.fn();
    render(<VisualStage illustration={ill(quiz("Câu A", "2"), 1, { isStreaming: true })} focusStep={null} onAction={onAction} />);
    fireEvent.click(screen.getByRole("button", { name: /^2/ }));
    expect(onAction).not.toHaveBeenCalled();
  });

  it("#11 hình chưa vẽ xong → nút 'Vẽ lại' gọi retry", () => {
    const retry = vi.fn();
    const { rerender } = render(<VisualStage illustration={ill("root = Scene(", 1, { error: "incomplete", retry })} focusStep={null} />);
    fireEvent.click(screen.getByRole("button", { name: "Vẽ lại" }));
    expect(retry).toHaveBeenCalledTimes(1);
    rerender(<VisualStage illustration={ill(quiz("Câu A", "2"), 1)} focusStep={null} />);
    expect(screen.queryByRole("button", { name: "Vẽ lại" })).toBeNull();
  });
});
