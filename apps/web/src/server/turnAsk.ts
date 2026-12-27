/** Một lời gọi model trả JSON, có model dự phòng khi chậm hay lỗi. */
import { GoogleGenAI } from "@google/genai";
import { thinkingConfigFor } from "@proannie/illustrator";
import { withBackup } from "./lessonCommand";

export interface AskArgs {
  /** Tên bước, để đo thời gian. */
  step?: string;
  system: string;
  data: unknown;
  schema?: object;
  wav?: string;
  maxTokens?: number;
  /** Model viết (mạnh hơn); mặc định là cặp model nhẹ. */
  model?: string;
}
export type Ask = (a: AskArgs) => Promise<{ json: any; usd: number }>;

const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"] as const;
/** USD / 1M token: chữ vào, tiếng vào, ra. */
const PRICE: Record<string, readonly [number, number, number]> = { "gemini-3.5-flash-lite": [0.3, 0.3, 2.5], "gemini-3.1-flash-lite": [0.25, 0.5, 1.5], "gemini-3.6-flash": [0.75, 0.75, 3.75], "gemini-3.8-flash": [0.75, 0.75, 3.75] };

export function geminiAsk(apiKey: string, signal?: AbortSignal): Ask {
  const ai = new GoogleGenAI({ apiKey });
  let turn = 0;
  const once = async (model: string, a: AskArgs) => {
    const r = await ai.models.generateContent({
      model,
      contents: [{ role: "user", parts: [...(a.wav ? [{ inlineData: { mimeType: "audio/wav", data: a.wav } }] : []), { text: JSON.stringify(a.data) }] }],
      config: { systemInstruction: a.system, temperature: 0.2, maxOutputTokens: a.maxTokens ?? 200, responseMimeType: "application/json", ...(a.schema ? { responseJsonSchema: a.schema } : {}), thinkingConfig: thinkingConfigFor(model), abortSignal: signal },
    });
    const u = r.usageMetadata;
    const audio = (u?.promptTokensDetails ?? []).filter((d) => d.modality === "AUDIO").reduce((n, d) => n + (d.tokenCount ?? 0), 0);
    const [ti, ai_, out] = PRICE[model] ?? PRICE["gemini-3.8-flash"]!;
    const usd = (((u?.promptTokenCount ?? 0) - audio) * ti + audio * ai_ + ((u?.candidatesTokenCount ?? 0) + (u?.thoughtsTokenCount ?? 0)) * out) / 1e6;
    return { json: JSON.parse(r.text ?? "null"), usd };
  };
  return (a) => {
    if (a.model) return withBackup(() => once(a.model!, a), () => once(MODELS[0], a), 6000);
    const k = turn++ % 2;
    return withBackup(() => once(MODELS[k]!, a), () => once(MODELS[1 - k]!, a), 3000);
  };
}
