import { GoogleGenAI, ThinkingLevel, type ThinkingConfig } from "@google/genai";
import type { VisualKind, VisualPlan } from "@proannie/contracts";
import { buildUserMessage } from "./message";
import { mockStream } from "./mock";
import { closeOpenConstructs, stripFences } from "./fence";
import { validateProgram } from "./validate";
import { gateOpenUI, schemaComponents } from "./gate";
import { withDeadlines } from "./deadline";
import { quizAnswerFix, retitleRoot } from "./patch";

/**
 * Default Illustrator model: stable, lowest-latency Gemini text model
 * (verified 2026-11-21 at https://ai.google.dev/gemini-api/docs/models → aistudio.google.com/docs/models).
 */
export const DEFAULT_ILLUSTRATOR_MODEL = "gemini-3.5-flash-lite";
/** Overall generation deadline (ms) before the model call is aborted and the fallback shown. */
export const DEFAULT_TIMEOUT_MS = 15_000;
/** Max wait (ms) for the model's first non-empty chunk. */
export const DEFAULT_FIRST_TOKEN_TIMEOUT_MS = 6_000;

export interface GenerateArgs {
  model: string;
  systemPrompt: string;
  userMessage: string;
  signal?: AbortSignal;
}
/** Raw model text stream (may contain fences / be invalid). Injectable for tests. */
export type GenerateFn = (args: GenerateArgs) => AsyncIterable<string>;

export interface IllustratorConfig {
  apiKey?: string;
  model?: string;
  systemPrompt: string;
  schema: object;
  fixtures: Record<VisualKind, string>;
  /** Overall deadline in ms (default 15 s): on expiry the model call is aborted and the fallback emitted. */
  timeoutMs?: number;
  /** First-token deadline in ms (default 6 s). */
  firstTokenTimeoutMs?: number;
  /** Test hook: replaces the @google/genai call. */
  _generate?: GenerateFn;
}

export interface Illustrator {
  stream(plan: VisualPlan, opts?: { signal?: AbortSignal }): AsyncIterable<string>;
}

/**
 * Lowest thinking setting each model family accepts (per ai.google.dev thinking docs):
 * Gemini 3.x Flash/Flash-Lite → MINIMAL; Gemini 4, 3.8-flash and Pro models don't accept MINIMAL → LOW;
 * Gemini 2.5 uses the legacy budget (0 = off). Gemini 3.5+ rejects thinkingBudget.
 */
export function thinkingConfigFor(model: string): ThinkingConfig {
  const m = model.toLowerCase();
  if (/gemini-2\./.test(m)) return { thinkingBudget: 0 };
  if (/gemini-4|gemini-3\.8|pro/.test(m)) return { thinkingLevel: ThinkingLevel.LOW };
  return { thinkingLevel: ThinkingLevel.MINIMAL };
}

function geminiGenerate(apiKey: string): GenerateFn {
  const ai = new GoogleGenAI({ apiKey });
  return async function* ({ model, systemPrompt, userMessage, signal }) {
    const res = await ai.models.generateContentStream({
      model,
      contents: [{ role: "user", parts: [{ text: userMessage }] }],
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.2,
        maxOutputTokens: 4096,
        thinkingConfig: thinkingConfigFor(model),
        abortSignal: signal,
      },
    });
    for await (const chunk of res) {
      if (signal?.aborted) return;
      const t = chunk.text;
      if (t) yield t;
    }
  };
}

/** Only the CALLER aborting counts as a silent stop; our own timeout abort must still fall back. */
function isAbort(signal?: AbortSignal): boolean {
  return !!signal?.aborted;
}

export function createIllustrator(cfg: IllustratorConfig): Illustrator {
  const generate = cfg._generate ?? (cfg.apiKey ? geminiGenerate(cfg.apiKey) : undefined);
  const model = cfg.model || DEFAULT_ILLUSTRATOR_MODEL;
  const totalMs = cfg.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const firstTokenMs = cfg.firstTokenTimeoutMs ?? DEFAULT_FIRST_TOKEN_TIMEOUT_MS;
  const components = schemaComponents(cfg.schema);

  /** Fixture for the plan's kind, with its root Scene retitled to the child's topic (last definition wins). */
  function fallback(plan: VisualPlan): string | null {
    const fixture = cfg.fixtures[plan.kind];
    if (!fixture) return null;
    const title = retitleRoot(fixture, cfg.schema, plan.topic);
    return "// fallback\n" + fixture + (title ? "\n" + title : "");
  }

  return {
    stream(plan, opts = {}) {
      const { signal } = opts;
      if (!generate) return mockStream(plan, cfg.fixtures, { signal });

      return (async function* () {
        // Own controller so a timeout can abort the model call; follows the caller's signal.
        const ctrl = new AbortController();
        const forward = () => ctrl.abort();
        signal?.addEventListener("abort", forward, { once: true });
        let text = "";
        let failed = false;
        try {
          const raw = generate({ model, systemPrompt: cfg.systemPrompt, userMessage: buildUserMessage(plan), signal: ctrl.signal });
          const timed = withDeadlines(raw, { firstTokenMs, totalMs, signal, onTimeout: () => ctrl.abort() });
          for await (const chunk of gateOpenUI(stripFences(timed), components)) {
            if (signal?.aborted) return;
            text += chunk;
            yield chunk;
          }
        } catch (e) {
          if (isAbort(signal)) return;
          failed = true;
          console.warn("[illustrator] generation failed, using fallback:", e instanceof Error ? e.message : e);
        } finally {
          signal?.removeEventListener("abort", forward);
          ctrl.abort(); // release the model request in every case (no-op if already finished)
        }
        if (signal?.aborted) return;
        if (!failed && validateProgram(text, cfg.schema).ok) {
          // Unsolvable quiz (answer not among choices) → append a corrective redefinition.
          const fix = quizAnswerFix(text, cfg.schema, plan);
          if (fix) yield (text.endsWith("\n") ? "" : "\n") + fix;
          return;
        }
        const fb = fallback(plan);
        if (!fb) return;
        // Close anything the broken output left open so the fallback parses standalone;
        // its `root = ...` is the last definition, so it supersedes the broken root.
        yield (text ? closeOpenConstructs(text) : "") + fb;
      })();
    },
  };
}
