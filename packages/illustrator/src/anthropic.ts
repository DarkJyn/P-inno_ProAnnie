import Anthropic from "@anthropic-ai/sdk";
import type { GenerateFn } from "./illustrator";

/**
 * Default backup Illustrator model: Claude Haiku 5.5. Measured 2026-12-03 with the per-kind prompts
 * (apps/web/bench/claude.bench.ts): 24/24 valid programs, first text after ~0.7 s, done after ~1.2 s.
 */
export const DEFAULT_BACKUP_MODEL = "claude-haiku-5-5";

/** Raw text stream from the Claude Messages API, same shape as the Gemini generator. */
export function anthropicGenerate(apiKey: string): GenerateFn {
  // No SDK retries: the Illustrator's own deadlines and fallback picture handle a slow or failing call.
  const client = new Anthropic({ apiKey, maxRetries: 0 });
  return async function* ({ model, systemPrompt, userMessage, signal }) {
    const stream = client.messages.stream(
      {
        model,
        max_tokens: 4096,
        // Thinking off: the task is transcribing a plan into OpenUI Lang, and the first text must arrive fast.
        thinking: { type: "disabled" },
        // The per-kind system prompt is identical across calls, so it is served from the prompt cache.
        system: [{ type: "text", text: systemPrompt, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: userMessage }],
      },
      { signal },
    );
    for await (const event of stream) {
      if (signal?.aborted) return;
      if (event.type === "content_block_delta" && event.delta.type === "text_delta" && event.delta.text) yield event.delta.text;
    }
  };
}
