// @vitest-environment node
/**
 * Benchmark: kiến trúc hiện tại (Flash-Lite + EduKit/OpenUI Lang) so với để LLM tự vẽ HTML/SVG.
 * Chạy:  cd apps/web && npx vitest run --config bench/vitest.config.ts
 * Cần GEMINI_API_KEY trong ../../.env.local. Kết quả: bench/results/<timestamp>.json
 */
import { test } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI, ThinkingLevel, type GenerateContentConfig } from "@google/genai";
import { buildUserMessage, validateProgram } from "@proannie/illustrator";
import type { VisualPlan } from "@proannie/contracts";
import { ILLUSTRATOR_BY_KIND } from "../src/server/illustratorByKind.generated";
import { ILLUSTRATOR_SCHEMA, ILLUSTRATOR_SYSTEM_PROMPT } from "../src/stage/illustratorAssets.generated";
import { BENCH_PLANS } from "./plans";

const env = Object.fromEntries(
  fs
    .readFileSync(path.resolve(__dirname, "../../../.env.local"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1).trim()]),
);

/** Prompt cho baseline "LLM tự vẽ": cùng yêu cầu sư phạm, nhưng không có thư viện component. */
const HTML_SYSTEM_PROMPT = `You are an illustrator for a Vietnamese voice tutor for children aged 5-8.
Given a lesson plan (JSON), produce ONE self-contained HTML fragment (no <html>/<head>, no external resources)
that visually explains the idea for a child who cannot read well: big friendly inline SVG drawings, bright colors,
very little text (Vietnamese labels of at most 6 words), simple CSS animations, numbered steps matching plan.steps,
and, if the plan has a quiz, a quiz section at the end with 3 big tappable choice buttons (one is plan.quiz.answer).
Output ONLY the HTML fragment, no markdown fences, no explanations.`;

interface Variant {
  id: string;
  label: string;
  model: string;
  format: "openui" | "html";
  thinking?: GenerateContentConfig["thinkingConfig"];
  /** Chỉ chạy một phần câu hỏi (model lớn đang xếp hàng lâu với key hiện tại). */
  subset?: boolean;
  /** Dùng prompt + schema CHUNG cho mọi kind (cách cũ) để so với prompt theo kind. */
  fullPrompt?: boolean;
}

const VARIANTS: Variant[] = [
  { id: "A0", label: "Cách cũ: 3.5 Flash-Lite + EduKit, prompt chung cho mọi kind", model: "gemini-3.5-flash-lite", format: "openui", thinking: { thinkingLevel: ThinkingLevel.MINIMAL }, fullPrompt: true },
  { id: "A", label: "Hiện tại: 3.5 Flash-Lite + EduKit (OpenUI Lang)", model: "gemini-3.5-flash-lite", format: "openui", thinking: { thinkingLevel: ThinkingLevel.MINIMAL } },
  { id: "B", label: "3.5 Flash-Lite tự vẽ HTML/SVG", model: "gemini-3.5-flash-lite", format: "html", thinking: { thinkingLevel: ThinkingLevel.MINIMAL } },
  { id: "C", label: "LLM mạnh hơn (3.7 Flash) tự vẽ HTML/SVG, cấu hình mặc định", model: "gemini-3.7-flash", format: "html", subset: true },
  { id: "D", label: "3.7 Flash + EduKit (OpenUI Lang)", model: "gemini-3.7-flash", format: "openui", thinking: { thinkingLevel: ThinkingLevel.LOW }, subset: true },
  { id: "E", label: "Gemini 4 Hydrogen tự vẽ HTML/SVG, cấu hình mặc định", model: "gemini-4-hydrogen", format: "html", subset: true },
];
const SUBSET_KINDS = new Set(["counting", "number_line", "process_steps", "cycle", "labeled_scene", "clock"]);
const CALL_TIMEOUT_MS = 360_000;

interface Row {
  variant: string;
  model: string;
  format: string;
  kind: string;
  topic: string;
  ttfbMs: number | null; // chunk đầu tiên
  firstPaintMs: number | null; // đủ để vẽ khung đầu tiên
  totalMs: number;
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  outChars: number;
  valid: boolean;
  errors: string[];
  error?: string;
}

/** Thời điểm có thể vẽ khung đầu: OpenUI = dòng root + 1 statement con hoàn chỉnh; HTML = phần tử SVG đầu tiên đóng xong. */
function canPaint(format: "openui" | "html", text: string): boolean {
  if (format === "openui") return (text.match(/\n[a-zA-Z_][\w]*\s*=\s*[A-Z]\w*\(/g)?.length ?? 0) >= 1 && /root\s*=\s*Scene\(/.test(text);
  return /<\/svg>/i.test(text);
}

function validHtml(text: string): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  const t = text.replace(/^```html?\s*|```\s*$/g, "").trim();
  if (!/<svg[\s>]/i.test(t)) errors.push("no <svg>");
  const opens = (t.match(/<svg[\s>]/gi) ?? []).length;
  const closes = (t.match(/<\/svg>/gi) ?? []).length;
  if (opens !== closes) errors.push(`svg tags unbalanced ${opens}/${closes}`);
  if (!/<button/i.test(t)) errors.push("no quiz buttons");
  if (/<script[\s>]/i.test(t)) errors.push("contains <script>");
  return { ok: errors.length === 0, errors };
}

async function runOne(ai: GoogleGenAI, v: Variant, plan: VisualPlan): Promise<Row> {
  // Như app thật: mỗi kind một prompt + schema riêng.
  const own = v.fullPrompt ? { systemPrompt: ILLUSTRATOR_SYSTEM_PROMPT, schema: ILLUSTRATOR_SCHEMA } : ILLUSTRATOR_BY_KIND[plan.kind];
  const systemPrompt = v.format === "openui" ? own.systemPrompt : HTML_SYSTEM_PROMPT;
  const user = v.format === "openui" ? buildUserMessage(plan, { tapQuiz: plan.kind === "cycle" || plan.kind === "process_steps" }) : `Lesson plan:\n${JSON.stringify(plan, null, 2)}`;
  const t0 = performance.now();
  let ttfb: number | null = null;
  let paint: number | null = null;
  let text = "";
  let usage: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number } = {};
  try {
    const ac = new AbortController();
    const to = setTimeout(() => ac.abort(), CALL_TIMEOUT_MS);
    const stream = await ai.models.generateContentStream({
      model: v.model,
      contents: [{ role: "user", parts: [{ text: user }] }],
      config: { systemInstruction: systemPrompt, temperature: 0.2, maxOutputTokens: 8192, abortSignal: ac.signal, ...(v.thinking ? { thinkingConfig: v.thinking } : {}) },
    });
    for await (const chunk of stream) {
      const c = chunk.text ?? "";
      if (c && ttfb === null) ttfb = performance.now() - t0;
      text += c;
      if (paint === null && canPaint(v.format, text)) paint = performance.now() - t0;
      if (chunk.usageMetadata) usage = chunk.usageMetadata;
    }
    clearTimeout(to);
  } catch (e) {
    return { variant: v.id, model: v.model, format: v.format, kind: plan.kind, topic: plan.topic, ttfbMs: ttfb, firstPaintMs: paint, totalMs: performance.now() - t0, inputTokens: 0, outputTokens: 0, thinkingTokens: 0, outChars: text.length, valid: false, errors: [], error: String((e as Error).message ?? e).slice(0, 200) };
  }
  const totalMs = performance.now() - t0;
  const check = v.format === "openui" ? validateProgram(text.replace(/^```\w*\s*|```\s*$/g, ""), own.schema) : validHtml(text);
  return {
    variant: v.id,
    model: v.model,
    format: v.format,
    kind: plan.kind,
    topic: plan.topic,
    ttfbMs: ttfb,
    firstPaintMs: paint,
    totalMs,
    inputTokens: usage.promptTokenCount ?? 0,
    outputTokens: usage.candidatesTokenCount ?? 0,
    thinkingTokens: usage.thoughtsTokenCount ?? 0,
    outChars: text.length,
    valid: check.ok,
    errors: check.errors.slice(0, 3),
    text,
  } as Row;
}

test("visual benchmark", async () => {
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const outDir = path.resolve(__dirname, "results");
  fs.mkdirSync(outDir, { recursive: true });
  const samplesDir = path.join(outDir, "samples");
  fs.mkdirSync(samplesDir, { recursive: true });
  const rows: Row[] = [];
  const log = (v: Variant, plan: VisualPlan, r: Row) => {
    rows.push(r);
    const ext = v.format === "html" ? "html" : "openui";
    const sample = path.join(samplesDir, `${v.id}-${plan.kind}.${ext}`);
    if (["cycle", "counting"].includes(plan.kind) && !fs.existsSync(sample)) fs.writeFileSync(sample, (r as Row & { text?: string }).text ?? "");
    console.log(`[${v.id}] ${plan.kind.padEnd(13)} ttfb=${r.ttfbMs?.toFixed(0)} paint=${r.firstPaintMs?.toFixed(0)} total=${r.totalMs.toFixed(0)} in=${r.inputTokens} out=${r.outputTokens} think=${r.thinkingTokens} valid=${r.valid}${r.error ? " ERR " + r.error : ""}`);
  };
  // Model lớn: chạy song song (tối đa 6) trên tập con, vì key hiện tại xếp hàng 1–5 phút mỗi lời gọi.
  const ONLY = process.env.ONLY?.split(",");
  const pick = (v: Variant) => !ONLY || ONLY.includes(v.id);
  const slow = VARIANTS.filter((v) => v.subset && pick(v)).flatMap((v) => BENCH_PLANS.filter((p) => SUBSET_KINDS.has(p.kind)).filter((p, i, arr) => arr.findIndex((q) => q.kind === p.kind) === i).map((p) => [v, p] as const));
  const slowDone = (async () => {
    const queue = [...slow];
    await Promise.all(Array.from({ length: 6 }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) log(job[0], job[1], await runOne(ai, job[0], job[1]));
    }));
  })();
  // Model nhanh: tuần tự trên đủ 24 câu, xen kẽ A/B.
  for (const plan of BENCH_PLANS) for (const v of VARIANTS.filter((x) => !x.subset && pick(x))) log(v, plan, await runOne(ai, v, plan));
  await slowDone;
  const file = path.join(outDir, `${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(file, JSON.stringify({ date: new Date().toISOString(), variants: VARIANTS, rows: rows.map(({ ...r }) => { if (r.format !== "openui") delete (r as { text?: string }).text; return r; }) }, null, 2));
  console.log("saved", file);
}, 60 * 60 * 1000);
