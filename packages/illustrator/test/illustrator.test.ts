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
  // the model gets its own signal (so timeouts can abort it) that follows the caller's
  expect(args.signal).toBeInstanceOf(AbortSignal);
});

test("caller abort propagates to the model call's signal", async () => {
  const ac = new AbortController();
  let seen: AbortSignal | undefined;
  async function* gen(a: { signal?: AbortSignal }) {
    seen = a.signal;
    yield 'root = Scene("A", [d])\n';
    ac.abort();
    yield 'd = Dots(1)';
  }
  await collect(createIllustrator({ ...base, apiKey: "k", _generate: gen }).stream(plan, { signal: ac.signal }));
  expect(seen?.aborted).toBe(true);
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
  expect(out).toContain("\n// fallback\n" + stubFixtures.counting);
  // #9: the fallback Scene is retitled to the plan topic (last definition of root wins)
  expect(out.endsWith(`\nroot = Scene("${plan.topic}", [d, q])`)).toBe(true);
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

// ---- output gate (#3e) ----

const warnQuiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});

test("free-form prose never reaches the client → only fallback is emitted", async () => {
  const warn = warnQuiet();
  const essay = "Trời mưa là do hơi nước bốc lên cao, gặp lạnh ngưng tụ thành mây. ".repeat(10);
  const chunks = await collect(
    createIllustrator({ ...base, apiKey: "k", _generate: () => fromArray([essay.slice(0, 50), essay.slice(50)]) }).stream(plan),
  );
  warn.mockRestore();
  const out = chunks.join("");
  expect(out).not.toContain("Trời mưa là do");
  expect(out.startsWith("// fallback\n")).toBe(true);
  expect(validateProgram(out, stubSchema).ok).toBe(true);
});

test("short prose with no statement at all → fallback", async () => {
  const warn = warnQuiet();
  const out = (await collect(createIllustrator({ ...base, apiKey: "k", _generate: () => fromArray(["Xin lỗi, mình không vẽ được."]) }).stream(plan))).join("");
  warn.mockRestore();
  expect(out).not.toContain("Xin lỗi");
  expect(out).toContain("// fallback");
});

test("leading blank / comment lines are held back until the first statement arrives", async () => {
  const gen = () => fromArray(["\n// hình đếm táo\n", "ro", 'ot = Scene("Táo", [d])\n', 'd = Dots(3, "táo")']);
  const chunks = await collect(createIllustrator({ ...base, apiKey: "k", _generate: gen }).stream(plan));
  const out = chunks.join("");
  expect(chunks[0]!.startsWith("\n// hình đếm táo\nroot = Scene(")).toBe(true);
  expect(out).not.toContain("fallback");
  expect(validateProgram(out, stubSchema).ok).toBe(true);
});

test("a non-root component statement first is also accepted", async () => {
  const out = (await collect(
    createIllustrator({ ...base, apiKey: "k", _generate: () => fromArray(['d = Dots(3, "táo")\nroot = Scene("Táo", [d])']) }).stream(plan),
  )).join("");
  expect(out).toBe('d = Dots(3, "táo")\nroot = Scene("Táo", [d])');
});

// ---- timeouts (#16) ----

function hanging(first?: string): GenerateFn {
  return ({ signal }) =>
    (async function* () {
      if (first) yield first;
      await new Promise((_, reject) => signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))));
    })();
}

test("first-token timeout → model call aborted, fallback emitted", async () => {
  const warn = warnQuiet();
  let seen: AbortSignal | undefined;
  const gen: GenerateFn = (a) => {
    seen = a.signal;
    return hanging()(a);
  };
  const t0 = Date.now();
  const out = (await collect(createIllustrator({ ...base, apiKey: "k", _generate: gen, firstTokenTimeoutMs: 30, timeoutMs: 5000 }).stream(plan))).join("");
  warn.mockRestore();
  expect(Date.now() - t0).toBeLessThan(2000);
  expect(seen?.aborted).toBe(true);
  expect(out).toContain("// fallback\n" + stubFixtures.counting);
});

test("overall deadline → abort mid-stream, close partial output, fallback", async () => {
  const warn = warnQuiet();
  const out = (await collect(
    createIllustrator({ ...base, apiKey: "k", _generate: hanging('root = Scene("A", ['), firstTokenTimeoutMs: 5000, timeoutMs: 40 }).stream(plan),
  )).join("");
  warn.mockRestore();
  expect(out.startsWith('root = Scene("A", [')).toBe(true);
  expect(out).toContain("// fallback");
  expect(validateProgram(out, stubSchema).ok).toBe(true);
});

test("generator that ignores abort still cannot stall past the deadline", async () => {
  const warn = warnQuiet();
  async function* deaf() {
    await new Promise(() => {}); // never resolves, ignores signal
    yield "x";
  }
  const out = (await collect(createIllustrator({ ...base, apiKey: "k", _generate: deaf, firstTokenTimeoutMs: 20 }).stream(plan))).join("");
  warn.mockRestore();
  expect(out).toContain("// fallback");
});

test("external abort while waiting → stops silently, no fallback", async () => {
  const ac = new AbortController();
  setTimeout(() => ac.abort(), 20);
  const out = (await collect(createIllustrator({ ...base, apiKey: "k", _generate: hanging() }).stream(plan, { signal: ac.signal }))).join("");
  expect(out).toBe("");
});

// ---- quiz answer fix (#5) ----

test("valid output with unsolvable quiz → corrective Quiz redefinition appended", async () => {
  const prog = `root = Scene("Táo", [d, q])\nd = Dots(3, "táo")\nq = Quiz("Có mấy quả?", ["2", "4"], "ba")`;
  const out = (await collect(createIllustrator({ ...base, apiKey: "k", _generate: () => fromArray([prog]) }).stream(plan))).join("");
  expect(out.startsWith(prog + "\n")).toBe(true);
  expect(out.slice(prog.length + 1)).toBe(`q = Quiz("Có mấy quả?", ["2", "3"], "3")`);
  expect(validateProgram(out, stubSchema).ok).toBe(true);
});

test("valid output with solvable quiz → nothing appended", async () => {
  const prog = `root = Scene("Táo", [d, q])\nd = Dots(3, "táo")\nq = Quiz("Có mấy quả?", ["2", "3"], "3")\n`;
  const out = (await collect(createIllustrator({ ...base, apiKey: "k", _generate: () => fromArray([prog]) }).stream(plan))).join("");
  expect(out).toBe(prog);
});
