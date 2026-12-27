/** Jev (TypeSafe): model phân loại, nhanh và rẻ. Chỉ dùng khi máy chủ có TYPESAFE_API_KEY; không log lời bé. */
const URL = "https://api.typesafe.ai/v1/systemone";
const JEV_MODEL = "jev-latest";
/** USD / 1M token vào; ra miễn phí. */
const PRICE = 0.042;

/** Hỏi Jev nhiều câu về cùng một tình huống trong một lần gọi. */
export type JevAsk = (state: object, questions: Record<string, object>) => Promise<{ answers: Record<string, any>; usd: number }>;
export function jevAsk(apiKey: string, opts: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {}): JevAsk {
  return async (state, questions) => {
    const res = await (opts.fetchImpl ?? fetch)(URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: JEV_MODEL, state, questions }),
      signal: opts.signal,
    });
    if (!res.ok) throw Object.assign(new Error(`jev ${res.status}`), { status: res.status });
    const j = (await res.json()) as { answers?: Record<string, any>; usage?: { input_tokens?: number } };
    return { answers: j.answers ?? {}, usd: ((j.usage?.input_tokens ?? 0) * PRICE) / 1e6 };
  };
}
