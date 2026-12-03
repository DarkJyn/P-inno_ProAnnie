import { afterEach, expect, test, vi } from "vitest";
import { createIllustrator, hedge, type GenerateArgs, type GenerateFn } from "../src/index";
import { collect, plan, stubFixtures, stubSchema } from "./stub";

afterEach(() => vi.restoreAllMocks());

const GOOD = `root = Scene("Chính", [d])\nd = Dots(3, "táo")`;
const SPARE = `root = Scene("Phụ", [d])\nd = Dots(2, "cam")`;
const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => (clearTimeout(t), reject(new Error("aborted"))), { once: true });
  });

/** Model giả: chờ `delay` ms rồi trả `text` (hoặc ném lỗi); ghi lại tham số và việc bị hủy. */
function fake(text: string | Error, delay = 0) {
  const calls: GenerateArgs[] = [];
  const fn: GenerateFn = async function* (args) {
    calls.push(args);
    if (delay) await sleep(delay, args.signal);
    if (text instanceof Error) throw text;
    yield text;
  };
  return { fn, calls };
}

const base = { systemPrompt: "SYS", schema: stubSchema, fixtures: stubFixtures, apiKey: "k", model: "main-model" };
const run = async (cfg: Parameters<typeof createIllustrator>[0]) => (await collect(createIllustrator(cfg).stream(plan))).join("");

test("model chính trả lời kịp: không gọi model dự phòng", async () => {
  const main = fake(GOOD);
  const spare = fake(SPARE);
  expect(await run({ ...base, _generate: main.fn, backup: { _generate: spare.fn, afterMs: 50 } })).toBe(GOOD);
  expect(spare.calls).toHaveLength(0);
});

test("model chính chưa ra chữ sau afterMs: gọi song song model dự phòng, lấy bên trả trước và hủy bên kia", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const main = fake(GOOD, 400);
  const spare = fake(SPARE, 10);
  expect(await run({ ...base, _generate: main.fn, backup: { _generate: spare.fn, model: "spare-model", afterMs: 30 } })).toBe(SPARE);
  expect(spare.calls[0]).toMatchObject({ model: "spare-model", systemPrompt: "SYS" });
  expect(spare.calls[0]!.userMessage).toBe(main.calls[0]!.userMessage);
  expect(main.calls[0]!.signal?.aborted).toBe(true);
  // log chỉ ghi lý do, không ghi nội dung kế hoạch
  const logged = JSON.stringify(warn.mock.calls);
  expect(logged).toMatch(/backup/);
  expect(logged).toMatch(/slow/);
  expect(logged).not.toContain(plan.topic);
});

test("model dự phòng đã được gọi nhưng model chính vẫn về trước: dùng hình của model chính", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const main = fake(GOOD, 60);
  const spare = fake(SPARE, 400);
  expect(await run({ ...base, _generate: main.fn, backup: { _generate: spare.fn, afterMs: 20 } })).toBe(GOOD);
  expect(spare.calls[0]!.signal?.aborted).toBe(true);
});

test("model chính lỗi trước khi ra chữ: gọi model dự phòng ngay, không chờ afterMs", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const main = fake(new Error("503 high demand"));
  const spare = fake(SPARE);
  const t0 = Date.now();
  expect(await run({ ...base, _generate: main.fn, backup: { _generate: spare.fn, afterMs: 5000 } })).toBe(SPARE);
  expect(Date.now() - t0).toBeLessThan(1000);
  expect(JSON.stringify(warn.mock.calls)).toMatch(/error/);
});

test("model chính trả về rỗng: coi như hỏng, dùng model dự phòng", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const empty: GenerateFn = async function* () {};
  expect(await run({ ...base, _generate: empty, backup: { _generate: fake(SPARE).fn, afterMs: 5000 } })).toBe(SPARE);
});

test("cả hai model đều hỏng: hình dự phòng của kind", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const out = await run({ ...base, _generate: fake(new Error("a")).fn, backup: { _generate: fake(new Error("b")).fn, afterMs: 10 } });
  expect(out).toBe("// fallback\n" + stubFixtures.counting + '\nroot = Scene("Bé đếm táo", [d, q])');
});

test("model dự phòng chậm quá hạn chữ đầu tiên: vẫn rơi về hình dự phòng đúng hạn", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const out = await run({ ...base, firstTokenTimeoutMs: 80, _generate: fake(GOOD, 2000).fn, backup: { _generate: fake(SPARE, 2000).fn, afterMs: 20 } });
  expect(out).toContain("// fallback\n");
});

test("không có khóa model chính nhưng có model dự phòng: dùng model dự phòng làm model chính (không phải mock)", async () => {
  const spare = fake(SPARE);
  expect(await run({ ...base, apiKey: undefined, backup: { _generate: spare.fn, model: "spare-model" } })).toBe(SPARE);
  expect(spare.calls[0]!.model).toBe("spare-model");
});

test("hedge: người gọi hủy thì cả hai model đều bị hủy", async () => {
  const ac = new AbortController();
  const seen: AbortSignal[] = [];
  const stuck = (signal: AbortSignal) =>
    (async function* () {
      seen.push(signal);
      await sleep(5000, signal);
      yield "x";
    })();
  const it = hedge(stuck, stuck, { afterMs: 10, signal: ac.signal });
  const p = collect(it).catch(() => []);
  await sleep(40);
  ac.abort();
  await p;
  expect(seen).toHaveLength(2);
  expect(seen.every((s) => s.aborted)).toBe(true);
});
