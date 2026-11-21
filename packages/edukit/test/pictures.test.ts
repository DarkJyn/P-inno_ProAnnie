import { describe, expect, it } from "vitest";
import { createParser, type ElementNode } from "@openuidev/react-lang";
import { VISUAL_KINDS } from "@proannie/contracts";
import { PICTURE_KEYS, resolvePicture } from "../src/pictures";
import { edukitFixtures } from "../src/fixtures";
import { edukitJSONSchema } from "../src/library";

describe("PICTURE_KEYS", () => {
  it("has at least 60 unique keys", () => {
    expect(PICTURE_KEYS.length).toBeGreaterThanOrEqual(60);
    expect(new Set(PICTURE_KEYS).size).toBe(PICTURE_KEYS.length);
  });

  it("every key resolves and is kebab-case", () => {
    for (const k of PICTURE_KEYS) {
      expect(resolvePicture(k), k).not.toBeNull();
      expect(k).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });

  it("unknown key resolves to null (rendered as the question mark); aliases and raw emoji work", () => {
    expect(resolvePicture("definitely-not-a-key")).toBeNull();
    expect(resolvePicture("Apples")).toBe(resolvePicture("apple"));
    expect(resolvePicture("táo")).toBe(resolvePicture("apple"));
    expect(resolvePicture("🦄")).toBe("🦄");
  });

  it("fixtures only use known picture keys", () => {
    const parser = createParser(edukitJSONSchema(), "Scene");
    const PICTURE_PROPS = new Set(["picture", "icon", "item", "center", "badge", "name", "hopper"]);
    const walk = (n: unknown, found: string[]): string[] => {
      if (Array.isArray(n)) n.forEach((x) => walk(x, found));
      else if (n && typeof n === "object") {
        const o = (n as ElementNode).type === "element" ? (n as ElementNode).props : (n as Record<string, unknown>);
        for (const [k, v] of Object.entries(o)) {
          if (PICTURE_PROPS.has(k) && typeof v === "string") found.push(v);
          else walk(v, found);
        }
      }
      return found;
    };
    for (const kind of VISUAL_KINDS) {
      for (const k of walk(parser.parse(edukitFixtures[kind]).root, [])) {
        expect(resolvePicture(k), `${kind}: ${k}`).not.toBeNull();
      }
    }
  });
});
