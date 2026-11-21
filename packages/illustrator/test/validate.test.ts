import { expect, test } from "vitest";
import { validateProgram } from "../src/index";
import { stubFixtures, stubSchema } from "./stub";

test("valid fixture is ok", () => {
  expect(validateProgram(stubFixtures.counting, stubSchema)).toEqual({ ok: true, errors: [] });
});

test.each([
  ["truncated", `root = Scene("A", [d])\nd = Dots(`],
  ["type mismatch", `root = Scene("A", [d])\nd = Dots("x")`],
  ["unknown component", `root = Foo(1)`],
  ["no root / garbage", `hello world`],
  ["empty", ``],
  ["unresolved ref", `root = Scene("A", [d, x])\nd = Dots(1)`],
])("invalid: %s", (_name, text) => {
  const r = validateProgram(text, stubSchema);
  expect(r.ok).toBe(false);
  expect(r.errors.length).toBeGreaterThan(0);
});
