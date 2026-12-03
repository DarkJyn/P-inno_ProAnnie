// @vitest-environment node
/**
 * Benchmark: Claude Haiku 5.5 làm model vẽ hình (dự phòng khi Gemini chậm) so với Gemini 3.5 Flash-Lite.
 * Cùng prompt theo kind, cùng schema, cùng luật kiểm như app thật. Chạy xen kẽ từng kế hoạch.
 * Chạy:  cd apps/web && BENCH=bench/claude.bench.ts npx vitest run --config bench/vitest.config.ts
 * Cần ANTHROPIC_API_KEY và GEMINI_API_KEY trong ../../.env.local. Kết quả: bench/results/claude-<timestamp>.json
 * ONLY=claude hoặc ONLY=gemini để chỉ chạy một bên.
 */
import { test } from "vitest";
import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { buildUserMessage, dioramaFix, validateProgram } from "@proannie/illustrator";
import type { VisualPlan } from "@proannie/contracts";
import { checkDiorama } from "@proannie/edukit/rules";
import { ILLUSTRATOR_BY_KIND } from "../src/server/illustratorByKind.generated";
import { BENCH_PLANS } from "./plans";

const env = Object.fromEntries(
  fs
    .readFileSync(path.resolve(__dirname, "../../../.env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1).trim()]),
);

/** PLANS=phenomena: chỉ chạy các câu hỏi hiện tượng tự nhiên (nơi sa bàn 3D được kỳ vọng). */
const PHENOMENA: VisualPlan[] = [
  { topic: "Vì sao trời mưa", ageBand: "lop1", kind: "cycle", keyIdea: "Nước bay lên thành mây rồi rơi xuống thành mưa", steps: ["Mặt Trời làm nước nóng lên", "Hơi nước bay lên cao", "Hơi nước tụ thành mây", "Mây nặng rơi thành mưa"], quiz: { question: "Mưa rơi từ đâu xuống?", kind: "choose", answer: "Đám mây" } },
  { topic: "Vì sao trời mưa", ageBand: "lop1", kind: "cycle", keyIdea: "Nước bay lên thành mây rồi rơi xuống", steps: ["Mặt Trời chiếu nắng", "Nước biển nóng lên", "Hơi nước bay lên", "Hơi nước thành mây", "Mây nặng rơi mưa"], quiz: { question: "Mây được làm từ gì?", kind: "choose", answer: "hơi nước" } },
  { topic: "Mưa từ đâu ra", ageBand: "5-6", kind: "process_steps", keyIdea: "Nước bốc hơi thành mây rồi rơi xuống", steps: ["Nắng làm nước bay hơi", "Hơi nước thành mây", "Mây rơi thành mưa"] },
  { topic: "Cầu vồng", ageBand: "lop1", kind: "process_steps", keyIdea: "Nắng chiếu qua mưa tạo cầu vồng", steps: ["Trời mưa", "Mưa tạnh, nắng lên", "Cầu vồng hiện ra"], quiz: { question: "Cái gì hiện ra sau mưa?", kind: "choose", answer: "cầu vồng" } },
  { topic: "Hạt lớn thành cây", ageBand: "lop1", kind: "process_steps", keyIdea: "Hạt cần đất, nước và nắng để lớn", steps: ["Gieo hạt xuống đất", "Tưới nước", "Hạt nảy mầm", "Cây lớn lên"] },
  { topic: "Ngày và đêm", ageBand: "lop2", kind: "cycle", keyIdea: "Trái Đất quay nên có ngày và đêm", steps: ["Mặt Trời mọc, trời sáng", "Mặt Trời lặn, trời tối"] },
];

const CLAUDE_MODEL = "claude-haiku-5-5";
const GEMINI_MODEL = "gemini-3.5-flash-lite";
const CALL_TIMEOUT_MS = 30_000;

interface Row {
  provider: "claude" | "gemini";
  model: string;
  kind: string;
  topic: string;
  ttfbMs: number | null;
  totalMs: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  valid: boolean;
  errors: string[];
  /** Component chính AI chọn (Diorama = sa bàn 3D). */
  main: string | null;
  /** Với Diorama: khớp kế hoạch (sau khi tự chỉnh nếu lệch 1 bước). */
  dioramaOk: boolean | null;
  stepsRepaired: number;
  error?: string;
  text: string;
}

type Stream = AsyncIterable<{ text: string; usage?: Partial<Pick<Row, "inputTokens" | "cacheReadTokens" | "outputTokens">> }>;

async function* claudeStream(client: Anthropic, system: string, user: string, signal: AbortSignal): Stream {
  const stream = client.messages.stream(
    {
      model: CLAUDE_MODEL,
      max_tokens: 4096,
      // tắt suy nghĩ: bài này chỉ là chép kế hoạch sang cú pháp, cần chữ đầu tiên ra thật nhanh
      thinking: { type: "disabled" },
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: user }],
    },
    { signal },
  );
  for await (const event of stream) {
    if (event.type === "content_block_delta" && event.delta.type === "text_delta") yield { text: event.delta.text };
  }
  const u = (await stream.finalMessage()).usage;
  yield { text: "", usage: { inputTokens: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), cacheReadTokens: u.cache_read_input_tokens ?? 0, outputTokens: u.output_tokens } };
}

async function* geminiStream(ai: GoogleGenAI, system: string, user: string, signal: AbortSignal): Stream {
  const stream = await ai.models.generateContentStream({
    model: GEMINI_MODEL,
    contents: [{ role: "user", parts: [{ text: user }] }],
    config: { systemInstruction: system, temperature: 0.2, maxOutputTokens: 4096, abortSignal: signal, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } },
  });
  for await (const chunk of stream) {
    const m = chunk.usageMetadata;
    yield { text: chunk.text ?? "", usage: m ? { inputTokens: m.promptTokenCount ?? 0, cacheReadTokens: m.cachedContentTokenCount ?? 0, outputTokens: m.candidatesTokenCount ?? 0 } : undefined };
  }
}

async function runOne(provider: Row["provider"], make: (system: string, user: string, signal: AbortSignal) => Stream, plan: VisualPlan): Promise<Row> {
  const own = ILLUSTRATOR_BY_KIND[plan.kind];
  const user = buildUserMessage(plan, { tapQuiz: plan.kind === "cycle" || plan.kind === "process_steps" });
  const row: Row = {
    provider,
    model: provider === "claude" ? CLAUDE_MODEL : GEMINI_MODEL,
    kind: plan.kind,
    topic: plan.topic,
    ttfbMs: null,
    totalMs: 0,
    inputTokens: 0,
    cacheReadTokens: 0,
    outputTokens: 0,
    valid: false,
    errors: [],
    main: null,
    dioramaOk: null,
    stepsRepaired: 0,
    text: "",
  };
  const t0 = performance.now();
  const ac = new AbortController();
  const to = setTimeout(() => ac.abort(), CALL_TIMEOUT_MS);
  try {
    for await (const c of make(own.systemPrompt, user, ac.signal)) {
      if (c.text && row.ttfbMs === null) row.ttfbMs = performance.now() - t0;
      row.text += c.text;
      if (c.usage) Object.assign(row, c.usage);
    }
  } catch (e) {
    row.error = (e instanceof Error ? e.message : String(e)).slice(0, 200);
  } finally {
    clearTimeout(to);
  }
  row.totalMs = performance.now() - t0;
  if (row.error) return row;
  const text = row.text.replace(/^```\w*\s*|```\s*$/g, "").trim();
  const check = validateProgram(text, own.schema);
  row.valid = check.ok;
  row.errors = check.ok ? [] : check.errors.slice(0, 3);
  row.main = /=\s*([A-Z]\w+)\(/.exec(text.split("\n").find((l) => !/^\s*root\s*=/.test(l) && /=\s*[A-Z]\w+\(/.test(l)) ?? "")?.[1] ?? null;
  if (check.ok && row.main === "Diorama") {
    const dio = dioramaFix(text, own.schema, plan, checkDiorama);
    row.dioramaOk = dio.ok;
    row.stepsRepaired = dio.repaired;
  }
  return row;
}

const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return Math.round(s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2);
};

test("Claude Haiku 5.5 so với Gemini 3.5 Flash-Lite cho việc vẽ hình", async () => {
  const only = process.env.ONLY?.split(",");
  const providers: [Row["provider"], (s: string, u: string, sig: AbortSignal) => Stream][] = [];
  if ((!only || only.includes("claude")) && env.ANTHROPIC_API_KEY) {
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, maxRetries: 0 });
    providers.push(["claude", (s, u, sig) => claudeStream(client, s, u, sig)]);
  }
  if ((!only || only.includes("gemini")) && env.GEMINI_API_KEY) {
    const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    providers.push(["gemini", (s, u, sig) => geminiStream(ai, s, u, sig)]);
  }
  if (!providers.length) throw new Error("Thiếu ANTHROPIC_API_KEY / GEMINI_API_KEY trong .env.local");

  const rows: Row[] = [];
  for (const plan of process.env.PLANS === "phenomena" ? PHENOMENA : BENCH_PLANS) {
    for (const [name, make] of providers) {
      const r = await runOne(name, make, plan);
      rows.push(r);
      console.log(
        `[${name}] ${plan.kind.padEnd(13)} ttfb=${r.ttfbMs?.toFixed(0) ?? "-"} total=${r.totalMs.toFixed(0)} in=${r.inputTokens} cache=${r.cacheReadTokens} out=${r.outputTokens} ` +
          `valid=${r.valid} main=${r.main}${r.dioramaOk === null ? "" : ` dioOk=${r.dioramaOk} repaired=${r.stepsRepaired}`}${r.error ? ` ERROR ${r.error}` : ""}${r.errors.length ? ` ${r.errors.join("; ")}` : ""}`,
      );
    }
  }
  for (const [name] of providers) {
    const mine = rows.filter((r) => r.provider === name);
    const ok = mine.filter((r) => !r.error);
    console.log(
      `== ${name}: ${ok.length}/${mine.length} trả lời, hợp lệ ${ok.filter((r) => r.valid).length}/${ok.length}, ` +
        `ttfb trung vị ${median(ok.map((r) => r.ttfbMs ?? Infinity).filter(Number.isFinite))} ms, tổng trung vị ${median(ok.map((r) => r.totalMs))} ms, ` +
        `token vào trung vị ${median(ok.map((r) => r.inputTokens))}, ra ${median(ok.map((r) => r.outputTokens))}, ` +
        `sa bàn ${ok.filter((r) => r.main === "Diorama").length} (khớp ${ok.filter((r) => r.dioramaOk).length})`,
    );
  }
  const dir = path.resolve(__dirname, "results");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `claude-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(file, JSON.stringify({ date: new Date().toISOString(), models: { claude: CLAUDE_MODEL, gemini: GEMINI_MODEL }, rows }, null, 2));
  console.log("wrote", file);
});
