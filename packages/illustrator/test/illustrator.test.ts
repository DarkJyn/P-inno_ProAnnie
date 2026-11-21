import { expect, test, vi } from "vitest";
import {
  createIllustrator,
  validateProgram,
  thinkingConfigFor,
  DEFAULT_ILLUSTRATOR_MODEL,
  type GenerateFn,
} from "../src/index";
import { collect, fromArray, plan, stubFixtures, stubSchema } from "./stub";

const base = { systemPrompt: "SYS", schema: stubSchema, fixtures: stubFixtures };
const good = `root = Scene("Táo", [d])\nd = Dots(3, "táo")`;

test("no key -> mock stream of fixture", async () => {
  const out = (await collect(createIllustrator({ ...base }).stream(plan))).join("");
  expect(out).toBe(stubFixtures.counting);
});

test("empty-string key also means mock", async () => {
  const out = (await collect(createIllustrator({ ...base, apiKey: "" }).stream(plan))).join("");
  expect(out).toBe(stubFixtures.counting);
});

test("_generate receives model, system prompt, user message, signal", async () => {
  const gen = vi.fn<GenerateFn>(() => fromArray([good]));
  const ac = new AbortController();
  const out = (await collect(createIllustrator({ ...base, apiKey: "k", _generate: gen }).stream(plan, { signal: ac.signal }))).join("");
  expect(out).toBe(good);
  const args = gen.mock.calls[0]![0];
  expect(args.model).toBe(DEFAULT_ILLUSTRATOR_MODEL);
  expect(args.systemPrompt).toBe("SYS");
  expect(args.userMessage).toContain(plan.topic);
  expect(args.signal).toBe(ac.signal);
});

test("custom model is passed through", async () => {
  const gen = vi.fn<GenerateFn>(() => fromArray([good]));
  await collect(createIllustrator({ ...base, apiKey: "k", model: "m-x", _generate: gen }).stream(plan));
  expect(gen.mock.calls[0]![0].model).toBe("m-x");
});

test("code fences are stripped (even split across chunks)", async () => {
  const ill = createIllustrator({
    ...base,
    apiKey: "k",
    _generate: () => fromArray(["``", '`openui\nroot = Scene("Táo", [d])\n', 'd = Dots(3, "táo")\n`', "``"]),
  });
  const out = (await collect(ill.stream(plan))).join("");
  expect(out).not.toContain("```");
  expect(out).not.toContain("// fallback");
  expect(validateProgram(out, stubSchema).ok).toBe(true);
});

test("broken output -> fallback appended; last root wins and whole text is valid", async () => {
  const ill = createIllustrator({
    ...base,
    apiKey: "k",
    _generate: () => fromArray(['root = Scene("Hỏng", [d])\n', 'd = Dots(3, ["a", "b']),
  });
  const out = (await collect(ill.stream(plan))).join("");
  expect(out).toContain("\n// fallback\n");
  expect(out.endsWith(stubFixtures.counting)).toBe(true);
  expect(validateProgram(out, stubSchema)).toEqual({ ok: true, errors: [] });
});

test("generator error mid-stream -> fallback instead of blank screen", async () => {
  async function* failing() {
    yield 'root = Scene("A", [';
    throw new Error("network");
  }
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const out = (await collect(createIllustrator({ ...base, apiKey: "k", _generate: failing }).stream(plan))).join("");
  warn.mockRestore();
  expect(out).toContain("// fallback");
  expect(validateProgram(out, stubSchema).ok).toBe(true);
});

test("abort stops generation and no fallback is appended", async () => {
  const ac = new AbortController();
  async function* slow() {
    yield 'root = Scene("A", [';
    ac.abort();
    yield "d])";
    yield "\nd = Dots(1)";
  }
  const out = (await collect(createIllustrator({ ...base, apiKey: "k", _generate: slow }).stream(plan, { signal: ac.signal }))).join("");
  expect(out).toBe('root = Scene("A", [');
});

test("thinkingConfigFor picks the lowest supported level", () => {
  expect(thinkingConfigFor("gemini-3.5-flash-lite")).toEqual({ thinkingLevel: "MINIMAL" });
  expect(thinkingConfigFor("gemini-3.8-flash")).toEqual({ thinkingLevel: "LOW" });
  expect(thinkingConfigFor("gemini-4-hydrogen")).toEqual({ thinkingLevel: "LOW" });
  expect(thinkingConfigFor("gemini-2.5-flash-lite")).toEqual({ thinkingBudget: 0 });
});
