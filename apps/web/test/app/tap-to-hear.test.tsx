// @vitest-environment jsdom
import "./dom-setup";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { edukitFixtures, edukitLibrary, setSpeaker, setTapToHearSuppressed } from "@proannie/edukit";

afterEach(() => {
  cleanup();
  setTapToHearSuppressed(false);
  setSpeaker(null);
  vi.unstubAllGlobals();
});

describe("EduKit chạm-để-nghe không chồng giọng Annie", () => {
  it("bị bỏ qua khi Annie đang nói, hoạt động lại sau đó", () => {
    const speaker = vi.fn();
    setSpeaker(speaker);
    const { container } = render(<Renderer response={edukitFixtures.labeled_scene} library={edukitLibrary} />);
    const tag = container.querySelector("[data-ek-tag='1']") as HTMLButtonElement;

    setTapToHearSuppressed(true);
    fireEvent.click(tag);
    expect(speaker).not.toHaveBeenCalled();

    setTapToHearSuppressed(false);
    fireEvent.click(tag);
    expect(speaker).toHaveBeenCalledTimes(1);
    expect(speaker.mock.calls[0]![1]).toBe("label");
  });

  it("EduKit không tự phát giọng trình duyệt (chỉ đi qua loa của app)", () => {
    const synthSpeak = vi.fn();
    vi.stubGlobal("speechSynthesis", { speak: synthSpeak, cancel: vi.fn() });
    vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
    const { container } = render(<Renderer response={edukitFixtures.labeled_scene} library={edukitLibrary} />);
    fireEvent.click(container.querySelector("[data-ek-tag='1']") as HTMLButtonElement);
    expect(synthSpeak).not.toHaveBeenCalled();
  });
});
