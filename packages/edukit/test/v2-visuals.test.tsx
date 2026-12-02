// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { edukitLibrary } from "../src/library";
import { PROMPT_EXTRA_EXAMPLES } from "../src/prompt";
import { edukitFixtures } from "../src/fixtures";
import { FocusStepProvider } from "../src/focus";
import { PICTURE_KEYS, PictureGlyph, resolvePicture } from "../src/pictures";
import { ART } from "../src/pictures/art";
import { pickBackdrop } from "../src/components/v2";
import { edukitPrompt } from "../src/prompt";

afterEach(cleanup);

const scene = (body: string, head = 'root = Scene("Thử", [x])') => `${head}\n${body}`;

describe("v2 picture-book art", () => {
  it("every ART key is a picture key (or chrysalis alias) and resolves to its SVG", () => {
    for (const k of Object.keys(ART)) {
      expect(PICTURE_KEYS, k).toContain(k);
      expect(resolvePicture(k)).toBe(`svg:${k}`);
    }
  });

  it("adds new keys chrysalis + pizza without removing old ones", () => {
    for (const k of ["chrysalis", "pizza", "cocoon", "sun", "earth", "hand", "baby"]) expect(PICTURE_KEYS).toContain(k);
    expect(resolvePicture("pupa")).toBe("svg:chrysalis");
    expect(resolvePicture("nòng-nọc")).toBe("svg:tadpole");
  });

  it("drawn keys render inline SVG (data-art=v2); only raw emoji written by the LLM stays emoji", () => {
    const { container } = render(
      <>
        <PictureGlyph name="frog" size={48} />
        <PictureGlyph name="🦄" size={48} />
        <PictureGlyph name="water" size={48} />
      </>,
    );
    const [frog, unicorn, water] = Array.from(container.querySelectorAll(".ek-glyph"));
    expect(frog.getAttribute("data-art")).toBe("v2");
    expect(frog.querySelector("svg")).not.toBeNull();
    expect(unicorn.getAttribute("data-art")).toBeNull();
    expect(unicorn.textContent).toBe("🦄");
    expect(water.getAttribute("data-art")).toBe("v2"); // alias → water-drop
  });

  it("v3: every picture key is a hand-drawn SVG (no OS emoji left in the library)", () => {
    const emoji = PICTURE_KEYS.filter((k) => !String(resolvePicture(k)).startsWith("svg:"));
    expect(emoji).toEqual([]);
  });

  it("each drawing renders with unique clip-path ids (no collisions when repeated)", () => {
    const { container } = render(
      <>
        <PictureGlyph name="apple" />
        <PictureGlyph name="apple" />
      </>,
    );
    const ids = Array.from(container.querySelectorAll("clipPath")).map((c) => c.id);
    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("Scene backdrop", () => {
  it("auto picks a theme from the icon and child pictures", () => {
    expect(pickBackdrop("rain", [])).toBe("sky");
    expect(pickBackdrop("sprout", [])).toBe("garden");
    expect(pickBackdrop("moon", [])).toBe("space");
    expect(pickBackdrop(undefined, [{ type: "element", props: { picture: "fish" } }])).toBe("water");
    expect(pickBackdrop("definitely-not-a-key", [])).toBe("warm");
    expect(pickBackdrop("rain", [], "classroom")).toBe("classroom");
  });

  it("renders the backdrop for fixtures and respects backdrop=none (optional prop at the end)", () => {
    const { container, unmount } = render(<Renderer response={edukitFixtures.cycle} library={edukitLibrary} />);
    expect(container.querySelector('[data-ek="scene"]')?.getAttribute("data-backdrop")).toBe("sky");
    expect(container.querySelector("svg.ek-backdrop")).not.toBeNull();
    unmount();
    const src = 'root = Scene("Mưa", [p], "rain", "none")\np = Picture("rain")';
    const r2 = render(<Renderer response={src} library={edukitLibrary} />);
    expect(r2.container.querySelector("svg.ek-backdrop")).toBeNull();
  });
});

describe("v2 component upgrades keep behaviour", () => {
  it("Cycle: active step tile + flowing arrow into it", () => {
    const { container } = render(
      <FocusStepProvider step={2}>
        <Renderer response={PROMPT_EXTRA_EXAMPLES[0]!} library={edukitLibrary} />
      </FocusStepProvider>,
    );
    const active = container.querySelector('[data-ek="cycle"] .ek-tile[data-state="active"]');
    expect(active?.getAttribute("data-step")).toBe("2");
    expect(container.querySelector('[data-ek="cycle"] [data-arrow="1"][data-active]')).not.toBeNull();
  });

  it("FractionBar look=pizza (new optional 5th arg) and old 4-arg form both render", () => {
    const pizza = render(<Renderer response={edukitFixtures.fraction} library={edukitLibrary} />);
    expect(pizza.container.querySelectorAll('[data-ek="fraction"] [data-shaded="true"]')).toHaveLength(1);
    pizza.unmount();
    const plain = render(
      <Renderer response={scene('x = FractionBar(4, 3, "bar", "Ba phần tư")')} library={edukitLibrary} />,
    );
    expect(plain.container.querySelectorAll('[data-ek="fraction"] [data-shaded="true"]')).toHaveLength(3);
  });

  it("Compare with > draws a tilted balance; vs does not", () => {
    const gt = render(
      <Renderer response={scene('x = Compare({label: "Năm", picture: "apple", count: 5}, {label: "Hai", picture: "apple", count: 2}, ">")')} library={edukitLibrary} />,
    );
    expect(gt.container.querySelector('[data-ek-balance=">"]')).not.toBeNull();
    gt.unmount();
    const vs = render(<Renderer response={edukitFixtures.compare} library={edukitLibrary} />);
    expect(vs.container.querySelector("[data-ek-balance]")).toBeNull();
  });

  it("CountingObjects groups > 5 into a ten-frame tray", () => {
    const { container } = render(<Renderer response={scene('x = CountingObjects("star", [8])')} library={edukitLibrary} />);
    expect(container.querySelector('.ek-tray[data-tens="true"]')?.querySelectorAll("button")).toHaveLength(8);
  });

  it("Quiz: correct answer bursts confetti", () => {
    const { container } = render(<Renderer response={edukitFixtures.counting} library={edukitLibrary} />);
    expect(container.querySelector("[data-ek-confetti]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^5/ }));
    expect(container.querySelector("[data-ek-confetti]")).not.toBeNull();
  });

  it("prompt documents the new optional props", () => {
    const p = edukitPrompt();
    expect(p).toContain("backdrop");
    expect(p).toContain("chocolate");
    expect(p).toContain("chrysalis");
  });
});
