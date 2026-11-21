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
