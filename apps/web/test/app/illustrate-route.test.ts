// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { IllustrateEvent, VisualPlan } from "@proannie/contracts";
import { POST } from "../../app/api/illustrate/route";
import { parseSSEChunk } from "@/stage/useIllustration";

const plan: VisualPlan = {
  topic: "Vì sao trời mưa?",
  ageBand: "5-6",
  kind: "cycle",
  keyIdea: "Nước bay lên thành mây rồi rơi xuống thành mưa.",
  steps: ["Nắng", "Hơi nước", "Mây", "Mưa"],
  quiz: { question: "Mây làm từ gì?", kind: "choose", answer: "Hơi nước" },
};

const post = (body: unknown, q = "") =>
  POST(
    new Request(`http://localhost/api/illustrate${q}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

let savedKey: string | undefined;
beforeEach(() => {
  savedKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
});
afterEach(() => {
  if (savedKey !== undefined) process.env.GEMINI_API_KEY = savedKey;
});

describe("POST /api/illustrate", () => {
  it("400 JSON khi plan sai", async () => {
    const res = await post({ plan: { topic: "x", kind: "not-a-kind" } });
    expect(res.status).toBe(400);
    expect(res.headers.get("content-type")).toMatch(/json/);
    const j = (await res.json()) as { error: string; issues: string[] };
    expect(j.error).toBe("invalid_plan");
    expect(j.issues.length).toBeGreaterThan(0);
  });

  it("400 khi body không phải JSON / thiếu plan", async () => {
    expect((await post("{oops")).status).toBe(400);
    expect((await post({})).status).toBe(400);
  });

  it("không key → stream SSE mẫu, ghép lại là chương trình Scene, kết thúc bằng done", async () => {
    const res = await post({ plan }, "?mock=1");
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/text\/event-stream/);
    expect(res.headers.get("cache-control")).toMatch(/no-store/);
    const raw = await res.text();
    const { events, rest } = parseSSEChunk(raw);
    expect(rest).toBe("");
    const deltas = events.filter((e): e is { delta: string } => "delta" in e);
    expect(deltas.length).toBeGreaterThan(1);
    expect(deltas.map((d) => d.delta).join("")).toMatch(/^root = Scene\(/);
    expect(events.at(-1)).toEqual({ done: true } satisfies IllustrateEvent);
    expect(events.some((e) => "error" in e)).toBe(false);
  });
});

describe("POST /api/illustrate — abuse guards (#3)", () => {
  const req = (body: string, headers: Record<string, string> = {}) =>
    POST(
      new Request("http://localhost/api/illustrate?mock=1", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body,
      }),
    );
  let ipN = 0;
  const ip = () => ({ "x-forwarded-for": `198.51.100.${++ipN}` });

  it("413 when Content-Length or the real body exceeds 4 KB", async () => {
    const big = JSON.stringify({ plan: { ...plan, data: { pad: "x".repeat(5000) } } });
    const r1 = await req(big, { ...ip(), "content-length": String(big.length) });
    expect(r1.status).toBe(413);
    expect((await r1.json()) as unknown).toEqual({ error: "payload_too_large" });
    expect((await req(big, ip())).status).toBe(413);
  });

  it.each([
    ["topic > 120", { topic: "a".repeat(121) }],
    ["keyIdea > 200", { keyIdea: "a".repeat(201) }],
    ["step > 80", { steps: ["ok", "a".repeat(81)] }],
    ["quiz.question > 120", { quiz: { ...plan.quiz!, question: "a".repeat(121) } }],
    ["quiz.answer > 40", { quiz: { ...plan.quiz!, answer: "a".repeat(41) } }],
    ["data JSON > 500 chars", { data: { s: "a".repeat(500) } }],
  ])("400 invalid_plan when %s", async (_n, patch) => {
    const res = await req(JSON.stringify({ plan: { ...plan, ...patch } }), ip());
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toBe("invalid_plan");
  });

  it("limits at the boundary are accepted", async () => {
    const ok = {
      ...plan,
      topic: "a".repeat(120),
      keyIdea: "a".repeat(200),
      steps: ["a".repeat(80)],
      quiz: { question: "a".repeat(120), kind: "choose" as const, answer: "a".repeat(40) },
      data: { s: "a".repeat(400) },
    };
    const res = await req(JSON.stringify({ plan: ok }), ip());
    expect(res.status).toBe(200);
    await res.body?.cancel();
  });

  it("429 JSON after 20 requests/min from one IP; other IPs unaffected", async () => {
    const h = ip();
    for (let i = 0; i < 20; i++) expect((await req("{}", h)).status).toBe(400);
    const res = await req("{}", h);
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toMatch(/^\d+$/);
    expect(((await res.json()) as { error: string }).error).toBe("rate_limited");
    expect((await req("{}", ip())).status).toBe(400);
  });

  it("403 for a cross-origin Origin; same-origin Origin passes", async () => {
    const bad = await req(JSON.stringify({ plan }), { ...ip(), origin: "https://evil.example" });
    expect(bad.status).toBe(403);
    expect(((await bad.json()) as { error: string }).error).toBe("forbidden_origin");
    const good = await req(JSON.stringify({ plan }), { ...ip(), origin: "http://localhost" });
    expect(good.status).toBe(200);
    await good.body?.cancel();
  });
});
