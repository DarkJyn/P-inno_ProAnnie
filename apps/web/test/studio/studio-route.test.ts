// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "../../app/api/studio/route";
import { streamStudio, TUTOR_SYSTEM_PROMPT } from "@/server/studio";
import { PLAN_MARK } from "@/server/replySplit";
import { parseSSEChunk } from "@/stage/useIllustration";
import type { StudioEvent } from "@/studio/events";

let savedKey: string | undefined;
beforeEach(() => {
  savedKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
});
afterEach(() => {
  if (savedKey !== undefined) process.env.GEMINI_API_KEY = savedKey;
});

const post = (body: unknown, q = "", headers: Record<string, string> = {}) =>
  POST(
    new Request(`http://localhost/api/studio${q}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );

async function collect(res: Response): Promise<StudioEvent[]> {
  const text = await res.text();
  return parseSSEChunk<StudioEvent>(text + "\n\n").events;
}
async function drain(iter: AsyncIterable<StudioEvent>): Promise<StudioEvent[]> {
  const out: StudioEvent[] = [];
  for await (const ev of iter) out.push(ev);
  return out;
}

describe("POST /api/studio", () => {
  it("400 khi câu hỏi rỗng, quá dài hoặc cấp học sai; 413 khi body quá lớn", async () => {
    expect((await post({ question: "  ", ageBand: "5-6" })).status).toBe(400);
    expect((await post({ question: "a".repeat(201), ageBand: "5-6" })).status).toBe(400);
    expect((await post({ question: "x", ageBand: "lop9" })).status).toBe(400);
    expect((await post({ question: "x".repeat(2000), ageBand: "5-6" })).status).toBe(413);
  });

  it("403 khi Origin khác origin", async () => {
    const res = await post({ question: "Vì sao trời mưa?", ageBand: "5-6" }, "", { Origin: "https://evil.example", Host: "localhost" });
    expect(res.status).toBe(403);
  });

  it("không key: meta(mock) → text… → plan → ui… → done, ghép lại thành lời + chương trình Scene", async () => {
    const res = await post({ question: "3 cộng 4 bằng mấy?", ageBand: "5-6" });
    expect(res.headers.get("content-type")).toMatch(/text\/event-stream/);
    const events = await collect(res);
    expect(events[0]).toEqual({ t: "meta", source: "mock", model: "kịch bản mẫu" });
    expect(events.at(-1)).toEqual({ t: "done" });
    const order = events.map((e) => e.t);
    expect(order.indexOf("plan")).toBeGreaterThan(order.lastIndexOf("text"));
    expect(order.indexOf("ui")).toBeGreaterThan(order.indexOf("plan"));
    const reply = events.flatMap((e) => (e.t === "text" ? [e.d] : [])).join("");
    const program = events.flatMap((e) => (e.t === "ui" ? [e.d] : [])).join("");
    expect(reply).toMatch(/^Mình cùng đếm táo nhé!\n\n1\. /);
    expect(program.startsWith("root = Scene(")).toBe(true);
    const plan = events.find((e) => e.t === "plan");
    expect(plan && plan.t === "plan" && plan.plan?.kind).toBe("counting");
  });

  it("câu hỏi ngoài kịch bản → chỉ chữ, plan null, không có ui", async () => {
    const events = await collect(await post({ question: "Hôm nay ăn gì?", ageBand: "lop1" }, "?mock=1"));
    const plan = events.find((e) => e.t === "plan");
    expect(plan).toEqual({ t: "plan", plan: null });
    expect(events.some((e) => e.t === "ui")).toBe(false);
    expect(events.at(-1)).toEqual({ t: "done" });
  });
});

describe("streamStudio (đường Gemini, model giả)", () => {
  const planJSON = JSON.stringify({
    topic: "Vì sao trời mưa?",
    ageBand: "5-6",
    kind: "cycle",
    keyIdea: "Nước bay lên thành mây rồi rơi xuống.",
    steps: ["Nắng", "Hơi nước", "Mây", "Mưa"],
    quiz: { question: "Mây làm từ gì?", kind: "choose", answer: "Hơi nước" },
  });
  const illustrator = {
    async *stream() {
      yield 'root = Scene("Mưa", [c])\n';
      yield 'c = Cycle([{label: "Nắng", picture: "sun"}])';
    },
  };

  it("tách lời và plan ở dấu hiệu, validate plan, rồi stream hình từ Illustrator", async () => {
    process.env.GEMINI_API_KEY = "x";
    const seen: { systemPrompt: string; userMessage: string }[] = [];
    const generate = async function* (a: { systemPrompt: string; userMessage: string }) {
      seen.push(a);
      yield "Mưa là nước rơi!\n1. Nắng\n2. Hơi nư";
      yield "ớc\n\n<<<PL";
      yield `AN>>>\n${planJSON}`;
    };
    const question = "Câu hỏi riêng XYZ-123?";
    const events = await drain(streamStudio({ question, ageBand: "5-6" }, { generate: generate as never, illustrator }));
    expect(events[0]).toMatchObject({ t: "meta", source: "gemini" });
    const reply = events.flatMap((e) => (e.t === "text" ? [e.d] : [])).join("");
    expect(reply).toBe("Mưa là nước rơi!\n1. Nắng\n2. Hơi nước\n\n");
    expect(reply).not.toContain("<<<");
    const plan = events.find((e) => e.t === "plan");
    expect(plan && plan.t === "plan" && plan.plan?.steps).toHaveLength(4);
    expect(events.flatMap((e) => (e.t === "ui" ? [e.d] : [])).join("")).toContain("Cycle(");
    expect(events.at(-1)).toEqual({ t: "done" });
    // Câu hỏi của bé chỉ đi vào khối dữ liệu, không nằm trong system prompt.
    expect(seen[0]!.systemPrompt).toBe(TUTOR_SYSTEM_PROMPT);
    expect(seen[0]!.systemPrompt).not.toContain(question);
    expect(seen[0]!.userMessage).toContain(question);
    expect(seen[0]!.userMessage).toContain("```json");
    expect(PLAN_MARK).toContain("PLAN");
  });

  it("plan lỗi định dạng → dùng kịch bản mẫu làm plan dự phòng, lời Annie vẫn giữ", async () => {
    process.env.GEMINI_API_KEY = "x";
    const generate = async function* () {
      yield `Mưa nhé!\n${PLAN_MARK}\n{"kind":"khong-co"}`;
    };
    const events = await drain(streamStudio({ question: "Vì sao trời mưa?", ageBand: "5-6" }, { generate, illustrator }));
    const plan = events.find((e) => e.t === "plan");
    expect(plan && plan.t === "plan" && plan.plan?.kind).toBe("cycle");
    expect(events.flatMap((e) => (e.t === "text" ? [e.d] : [])).join("")).toBe("Mưa nhé!\n");
  });

  it("Gemini lỗi trước khi có chữ → chuyển sang kịch bản mẫu (fallback), vẫn hoàn tất", async () => {
    process.env.GEMINI_API_KEY = "x";
    const generate = async function* () {
      throw new Error("network down");
      yield "";
    };
    const events = await drain(streamStudio({ question: "Vì sao trời mưa?", ageBand: "5-6" }, { generate, illustrator }));
    expect(events.filter((e) => e.t === "meta")).toEqual([
      { t: "meta", source: "gemini", model: expect.any(String) },
      { t: "meta", source: "mock", model: "kịch bản mẫu", fallback: true },
    ]);
    expect(events.at(-1)).toEqual({ t: "done" });
    expect(events.some((e) => e.t === "ui")).toBe(true);
  });

  it("Gemini lỗi giữa chừng sau khi đã có chữ → error, không bịa tiếp", async () => {
    process.env.GEMINI_API_KEY = "x";
    const generate = async function* () {
      yield "Mưa là";
      throw new Error("boom");
    };
    const events = await drain(streamStudio({ question: "Vì sao trời mưa?", ageBand: "5-6" }, { generate, illustrator }));
    expect(events.at(-1)).toEqual({ t: "error", message: "tutor_failed" });
    expect(events.some((e) => e.t === "plan")).toBe(false);
  });
});
