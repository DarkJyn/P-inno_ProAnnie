// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AnnieAvatar, annieLabels } from "../src/assets/annie/AnnieAvatar";
import { EduThemeProvider, annieStates } from "../src/theme";

afterEach(cleanup);

describe("AnnieAvatar", () => {
  it("exposes the 5 states", () => {
    expect([...annieStates]).toEqual(["idle", "listening", "thinking", "speaking", "happy"]);
  });

  it.each(annieStates)("renders state %s with a Vietnamese label", (state) => {
    const { container } = render(
      <EduThemeProvider>
        <AnnieAvatar state={state} />
      </EduThemeProvider>,
    );
    expect(container.querySelector(".ek-root")).not.toBeNull();
    const svg = screen.getByRole("img", { name: annieLabels[state] });
    expect(svg.getAttribute("data-state")).toBe(state);
    expect(svg.getAttribute("class")).toContain(`ek-annie--${state}`);
    expect(svg.getAttribute("width")).toBe("160");
    expect(annieLabels[state]).toMatch(/^Annie /);
  });

  it("respects the size prop", () => {
    render(<AnnieAvatar state="happy" size={96} />);
    const svg = screen.getByRole("img");
    expect(svg.getAttribute("width")).toBe("96");
    expect(svg.getAttribute("height")).toBe("96");
  });

  it("renders a distinct pose per state", () => {
    const markup = annieStates.map((s) => render(<AnnieAvatar state={s} />).container.innerHTML.replace(/ek-annie--\w+|data-state="\w+"|<title>.*?<\/title>|aria-label="[^"]*"/g, ""));
    expect(new Set(markup).size).toBe(annieStates.length);
  });
});
