import { GoogleGenAI, ThinkingLevel, type ThinkingConfig } from "@google/genai";
import type { VisualKind, VisualPlan } from "@proannie/contracts";
import { buildUserMessage } from "./message";
import { mockStream } from "./mock";
import { closeOpenConstructs, stripFences } from "./fence";
import { validateProgram } from "./validate";
import { gateOpenUI, schemaComponents } from "./gate";
import { withDeadlines } from "./deadline";
import { dioramaFix, quizAnswerFix, retitleRoot, type DioramaCheck } from "./patch";
import { hedge } from "./hedge";
import { DEFAULT_BACKUP_MODEL, anthropicGenerate } from "./anthropic";

/**
 * Default Illustrator model: stable, lowest-latency Gemini text model
 * (verified 2026-11-21 at https://ai.google.dev/gemini-api/docs/models → aistudio.google.com/docs/models).
 */
export const DEFAULT_ILLUSTRATOR_MODEL = "gemini-3.5-flash-lite";
/** Overall generation deadline (ms) before the model call is aborted and the fallback shown. */
export const DEFAULT_TIMEOUT_MS = 15_000;
/** Max wait (ms) for the model's first non-empty chunk. */
export const DEFAULT_FIRST_TOKEN_TIMEOUT_MS = 6_000;
/** How long (ms) the primary model may stay silent before the backup model is called alongside it. */
export const DEFAULT_BACKUP_AFTER_MS = 2_500;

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
  /**
   * Per-kind system prompt + schema. The server knows plan.kind before calling the model, so each call
   * only pays for the components of that kind, and the kind's schema rejects components of other kinds.
   * Kinds missing here use `systemPrompt` / `schema`.
   */
  byKind?: Partial<Record<VisualKind, { systemPrompt: string; schema: object }>>;
  /** Kinds that may be drawn as a Diorama with a tap-in-the-scene quiz (changes the quiz line of the user message). */
  tapQuizKinds?: readonly VisualKind[];
  /** Fallback program built from the plan itself; null (or an invalid program) → the fixture for the kind. */
  planFallback?: (plan: VisualPlan) => string | null;
  /** Domain check for Diorama components (EduKit's pure rules, injected so this package stays EduKit-free). */
  checkDiorama?: DioramaCheck;
  /**
   * Backup model (Claude) for when the primary is slow or failing: if the primary has produced no text
   * after `afterMs`, or fails before its first text, the backup is called with the same prompt and
   * whichever answers first is drawn. With no primary key the backup is used on its own.
   */
  backup?: {
    apiKey?: string;
    model?: string;
    afterMs?: number;
    /** Test hook: replaces the Anthropic call. */
    _generate?: GenerateFn;
  };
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
  const main = cfg._generate ?? (cfg.apiKey ? geminiGenerate(cfg.apiKey) : undefined);
  const spare = cfg.backup?._generate ?? (cfg.backup?.apiKey ? anthropicGenerate(cfg.backup.apiKey) : undefined);
  const spareModel = cfg.backup?.model || DEFAULT_BACKUP_MODEL;
  const backupAfterMs = cfg.backup?.afterMs ?? DEFAULT_BACKUP_AFTER_MS;
  // No primary key but a backup key: the backup is the only model.
  const generate = main ?? spare;
  const model = main ? cfg.model || DEFAULT_ILLUSTRATOR_MODEL : spareModel;
  const totalMs = cfg.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const firstTokenMs = cfg.firstTokenTimeoutMs ?? DEFAULT_FIRST_TOKEN_TIMEOUT_MS;
  /** Prompt + schema for this plan's kind (falls back to the shared ones). */
  const forKind = (plan: VisualPlan) => cfg.byKind?.[plan.kind] ?? { systemPrompt: cfg.systemPrompt, schema: cfg.schema };

  /**
   * Fallback picture: the plan-built program when there is one (it already carries the topic and the
   * plan's own steps), else the fixture for the kind with its root Scene retitled to the child's topic.
   * Checked against the full schema: the page renders with the full library.
   */
  function fallback(plan: VisualPlan): string | null {
    let own: string | null = null;
    try {
      own = cfg.planFallback?.(plan) ?? null;
    } catch {
      own = null;
    }
    if (own && validateProgram(own, cfg.schema).ok) return "// fallback\n" + own;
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
        const sel = forKind(plan);
        const ctrl = new AbortController();
        const forward = () => ctrl.abort();
        signal?.addEventListener("abort", forward, { once: true });
        let text = "";
        let failed = false;
        try {
          const userMessage = buildUserMessage(plan, { tapQuiz: !!cfg.tapQuizKinds?.includes(plan.kind) });
          const call = (fn: GenerateFn, m: string) => (s: AbortSignal) => fn({ model: m, systemPrompt: sel.systemPrompt, userMessage, signal: s });
          const raw =
            main && spare
              ? hedge(call(main, model), call(spare, spareModel), {
                  afterMs: backupAfterMs,
                  signal: ctrl.signal,
                  // Reason only: plan content is never logged.
                  onBackup: (reason) => console.warn("[illustrator] backup model called:", reason),
                })
              : generate({ model, systemPrompt: sel.systemPrompt, userMessage, signal: ctrl.signal });
          const timed = withDeadlines(raw, { firstTokenMs, totalMs, signal, onTimeout: () => ctrl.abort() });
          for await (const chunk of gateOpenUI(stripFences(timed), schemaComponents(sel.schema))) {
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
        if (!failed && validateProgram(text, sel.schema).ok) {
          // Unsolvable quiz (answer not among choices) → append a corrective redefinition.
          const fixes = [quizAnswerFix(text, sel.schema, plan)].filter(Boolean);
          // Diorama: must match the plan's steps; a wrong tap-quiz key is corrected the same way.
          const dio = cfg.checkDiorama ? dioramaFix([text, ...fixes].join("\n"), sel.schema, plan, cfg.checkDiorama) : null;
          if (dio?.fix) fixes.push(dio.fix);
          // Counts only: plan content is never logged.
          if (dio && (dio.unknown || dio.dropped || dio.repaired))
            console.warn("[illustrator] diorama keys:", { unknown: dio.unknown, quizDropped: dio.dropped, stepsRepaired: dio.repaired });
          if (!dio || dio.ok) {
            if (fixes.length) yield (text.endsWith("\n") ? "" : "\n") + fixes.join("\n");
            return;
          }
          console.warn("[illustrator] diorama does not match the plan steps, using fallback");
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
