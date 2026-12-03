import { afterEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { createLibrary, defineComponent } from "@openuidev/lang-core";
import type { VisualPlan } from "@proannie/contracts";
import { buildUserMessage, createIllustrator, dioramaFix, validateProgram, type DioramaCheck, type GenerateFn } from "../src/index";
import { collect, fromArray, plan, stubFixtures, stubSchema } from "./stub";

afterEach(() => vi.restoreAllMocks());

const c = (name: string, props: z.ZodObject) => defineComponent({ name, description: name, props, component: null });
const Scene = c("Scene", z.object({ title: z.string(), children: z.array(z.any()) }));
const Dots = c("Dots", z.object({ count: z.number(), label: z.string().optional() }));
const Quiz = c("Quiz", z.object({ question: z.string(), choices: z.array(z.any()), answer: z.string() }));
const Ring = c("Ring", z.object({ steps: z.array(z.any()) }));
const Diorama = c("Diorama", z.object({ place: z.string(), steps: z.array(z.any()), loop: z.boolean().optional(), quiz: z.any().optional() }));
const lib = (...components: unknown[]) => createLibrary({ root: "Scene", components } as never).toJSONSchema();

/** Schema đầy đủ (mọi component) và schema riêng của kind cycle (không có Dots). */
const full = lib(Scene, Dots, Quiz, Ring, Diorama);
const cycleSchema = lib(Scene, Quiz, Ring, Diorama);
const cyclePlan: VisualPlan = {
  topic: "Vì sao trời mưa?",
  ageBand: "5-6",
  kind: "cycle",
  keyIdea: "Nước bốc hơi thành mây rồi mưa",
  steps: ["Nắng lên", "Nước bốc hơi", "Mưa rơi"],
  quiz: { question: "Mây từ đâu ra?", kind: "choose", answer: "Hơi nước" },
};
const fixtures = { ...stubFixtures, cycle: `root = Scene("Mẫu", [r])\nr = Ring(["a", "b"])` };
const base = { systemPrompt: "SYS", schema: full, fixtures, apiKey: "k" };
const run = async (cfg: Parameters<typeof createIllustrator>[0], p: VisualPlan = cyclePlan) => (await collect(createIllustrator(cfg).stream(p))).join("");
const DIO3 = `root = Scene("Mưa", [d])\nd = Diorama("coast", [["sun_shine"], ["evaporate"], ["rain"]], true, "steam")`;
const okCheck: DioramaCheck = () => ({ ok: true, unknown: 0, quiz: "ok" });

test("byKind: prompt của đúng kind được gửi; kind khác dùng prompt chung", async () => {
  const gen = vi.fn<GenerateFn>(() => fromArray([DIO3]));
  const cfg = { ...base, _generate: gen, byKind: { cycle: { systemPrompt: "SYS-CYCLE", schema: cycleSchema } } };
  await run(cfg);
  expect(gen.mock.calls[0]![0].systemPrompt).toBe("SYS-CYCLE");
  gen.mockImplementation(() => fromArray([`root = Scene("Táo", [d])\nd = Dots(3)`]));
  await run(cfg, { ...plan, kind: "counting" });
  expect(gen.mock.calls[1]![0].systemPrompt).toBe("SYS");
});

test("byKind: component của kind khác bị schema theo kind bắt → hình dự phòng", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const wrong = `root = Scene("Táo", [d])\nd = Dots(3)`;
  expect(validateProgram(wrong, full).ok).toBe(true);
  const out = await run({ ...base, _generate: () => fromArray([wrong]), byKind: { cycle: { systemPrompt: "S", schema: cycleSchema } } });
  expect(out).toContain("// fallback\n" + fixtures.cycle);
  expect(validateProgram(out, full).ok).toBe(true);
});

test("planFallback: hình dự phòng dựng từ kế hoạch thay cho fixture", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const own = `root = Scene("Vì sao trời mưa?", [main])\nmain = Ring(["Nắng lên", "Nước bốc hơi", "Mưa rơi"])`;
  const planFallback = vi.fn(() => own);
  const out = await run({ ...base, planFallback, _generate: () => fromArray(["xin lỗi, tôi không vẽ được ".repeat(20)]) });
  expect(out).toBe("// fallback\n" + own);
  expect(planFallback).toHaveBeenCalledWith(cyclePlan);
});

test("planFallback trả null hoặc chương trình hỏng → vẫn dùng fixture", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const bad = () => fromArray(["không phải chương trình ".repeat(20)]);
  expect(await run({ ...base, planFallback: () => null, _generate: bad })).toContain("// fallback\n" + fixtures.cycle);
  expect(await run({ ...base, planFallback: () => "root = Nope(", _generate: bad })).toContain("// fallback\n" + fixtures.cycle);
});

test("checkDiorama ok=false (lệch số bước) → hình dự phòng thay cho hình lệch", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const own = `root = Scene("Mưa", [main])\nmain = Ring(["a", "b", "c"])`;
  const check = vi.fn<DioramaCheck>(() => ({ ok: false, unknown: 0, quiz: "none" }));
  const out = await run({ ...base, _generate: () => fromArray([DIO3]), checkDiorama: check, planFallback: () => own });
  expect(check.mock.calls[0]![0]).toMatchObject({ place: "coast", quiz: "steam" });
  expect(check.mock.calls[0]![1]).toBe(cyclePlan);
  expect(out.endsWith("// fallback\n" + own)).toBe(true);
  expect(validateProgram(out, full).ok).toBe(true);
  expect(warn).toHaveBeenCalled();
});

test("checkDiorama sửa đáp án: nối một câu lệnh định nghĩa lại Diorama", async () => {
  const out = await run({ ...base, _generate: () => fromArray([DIO3]), checkDiorama: () => ({ ok: true, unknown: 0, quiz: { answer: "cloud" } }) });
  expect(out).toBe(DIO3 + '\nd = Diorama("coast", [["sun_shine"], ["evaporate"], ["rain"]], true, "cloud")');
  expect(validateProgram(out, full).ok).toBe(true);
});

test("checkDiorama chỉnh số bước: nối câu lệnh định nghĩa lại Diorama, không dùng hình dự phòng; log chỉ có số đếm", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const steps = [["sun_shine"], ["evaporate", "rain"]];
  const out = await run({ ...base, _generate: () => fromArray([DIO3]), checkDiorama: () => ({ ok: true, unknown: 0, quiz: "ok", steps }), planFallback: () => "root = Scene(\"X\", [])" });
  expect(out).toBe(DIO3 + '\nd = Diorama("coast", [["sun_shine"], ["evaporate", "rain"]], true, "steam")');
  expect(out).not.toContain("// fallback");
  const logged = JSON.stringify(warn.mock.calls);
  expect(logged).toMatch(/stepsRepaired/);
  for (const secret of [cyclePlan.topic, ...cyclePlan.steps!]) expect(logged).not.toContain(secret);
});

test("chỉnh số bước và sửa đáp án cùng lúc: một câu lệnh duy nhất", async () => {
  const out = await run({ ...base, _generate: () => fromArray([DIO3]), checkDiorama: () => ({ ok: true, unknown: 0, quiz: { answer: "cloud" }, steps: [["rain"]] }) });
  expect(out).toBe(DIO3 + '\nd = Diorama("coast", [["rain"]], true, "cloud")');
});

test("chương trình đạt: không nối gì thêm, không cảnh báo", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(await run({ ...base, _generate: () => fromArray([DIO3]), checkDiorama: okCheck })).toBe(DIO3);
  expect(warn).not.toHaveBeenCalled();
});

test("khóa lạ / câu đố bị bỏ: chỉ ghi số đếm, không ghi nội dung kế hoạch", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const out = await run({ ...base, _generate: () => fromArray([DIO3]), checkDiorama: () => ({ ok: true, unknown: 2, quiz: "drop" }) });
  expect(out).toBe(DIO3);
  const logged = JSON.stringify(warn.mock.calls);
  expect(logged).toMatch(/unknown/);
  expect(logged).toContain("2");
  for (const secret of [cyclePlan.topic, cyclePlan.keyIdea, ...cyclePlan.steps!, cyclePlan.quiz!.answer]) expect(logged).not.toContain(secret);
});

test("không có Diorama thì không gọi checkDiorama", async () => {
  const check = vi.fn<DioramaCheck>(okCheck);
  const ring = `root = Scene("Mưa", [r])\nr = Ring(["a", "b", "c"])`;
  expect(await run({ ...base, _generate: () => fromArray([ring]), checkDiorama: check })).toBe(ring);
  expect(check).not.toHaveBeenCalled();
});

test("dioramaFix: Diorama viết thẳng trong Scene → định nghĩa lại root", () => {
  const inline = `root = Scene("Mưa", [Diorama("coast", [["rain"]], false, "moon")])`;
  const r = dioramaFix(inline, full, cyclePlan, () => ({ ok: true, unknown: 1, quiz: { answer: "rain" } }));
  expect(r).toMatchObject({ ok: true, unknown: 1, dropped: 0, found: 1 });
  expect(r.fix).toBe('root = Scene("Mưa", [Diorama("coast", [["rain"]], false, "rain")])');
});

test("dioramaFix: hàm kiểm ném lỗi → coi như đạt, không sửa", () => {
  const r = dioramaFix(DIO3, full, cyclePlan, () => {
    throw new Error("boom");
  });
  expect(r).toMatchObject({ ok: true, fix: "" });
});

test("lời nhắn cho AI: kind có sa bàn thì cho phép câu đố chạm vào vật", () => {
  const tap = buildUserMessage(cyclePlan, { tapQuiz: true });
  expect(tap).toMatch(/Diorama/);
  expect(tap).not.toMatch(/^- Đặt Quiz ở cuối Scene, dùng đúng/m);
  const normal = buildUserMessage(cyclePlan);
  expect(normal).toMatch(/^- Đặt Quiz ở cuối Scene, dùng đúng/m);
  expect(normal).not.toMatch(/Diorama/);
});

test("tapQuizKinds: lời nhắn của kind đó nhắc tới Diorama", async () => {
  const gen = vi.fn<GenerateFn>(() => fromArray([DIO3]));
  await run({ ...base, _generate: gen, tapQuizKinds: ["cycle"] });
  expect(gen.mock.calls[0]![0].userMessage).toMatch(/Diorama/);
  await run({ ...base, _generate: gen, tapQuizKinds: ["process_steps"] });
  expect(gen.mock.calls[1]![0].userMessage).not.toMatch(/Diorama/);
});

test("schema mẫu cũ vẫn dùng được (không cấu hình gì thêm)", async () => {
  const good = `root = Scene("Táo", [d])\nd = Dots(3, "táo")`;
  const out = (await collect(createIllustrator({ systemPrompt: "SYS", schema: stubSchema, fixtures: stubFixtures, apiKey: "k", _generate: () => fromArray([good]) }).stream(plan))).join("");
  expect(out).toBe(good);
});

test("dioramaFix: quiz = remove → định nghĩa lại Diorama không còn câu đố", () => {
  const r = dioramaFix(DIO3, full, { ...cyclePlan, quiz: undefined }, () => ({ ok: true, unknown: 0, quiz: "remove" }));
  expect(r.fix).toBe('d = Diorama("coast", [["sun_shine"], ["evaporate"], ["rain"]], true)');
  expect(validateProgram(DIO3 + "\n" + r.fix, full).ok).toBe(true);
});
