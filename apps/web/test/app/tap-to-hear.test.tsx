// @vitest-environment jsdom
import "./dom-setup";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { edukitFixtures, edukitLibrary, setTapToHearSuppressed } from "@proannie/edukit";

afterEach(() => {
  cleanup();
  setTapToHearSuppressed(false);
  vi.unstubAllGlobals();
});

describe("EduKit chạm-để-nghe không chồng giọng Annie", () => {
  it("bị bỏ qua khi Annie đang nói, hoạt động lại sau đó", () => {
    const speak = vi.fn();
    const cancel = vi.fn();
    vi.stubGlobal("speechSynthesis", { speak, cancel });
    vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
    const { container } = render(<Renderer response={edukitFixtures.labeled_scene} library={edukitLibrary} />);
    const tag = container.querySelector("[data-ek-tag='1']") as HTMLButtonElement;

    setTapToHearSuppressed(true);
    fireEvent.click(tag);
    expect(speak).not.toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled(); // không cắt giọng Annie (mock dùng speechSynthesis)

    setTapToHearSuppressed(false);
    fireEvent.click(tag);
    expect(speak).toHaveBeenCalledTimes(1);
  });
});
