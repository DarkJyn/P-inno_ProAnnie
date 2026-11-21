// @vitest-environment node
/** Đo token/độ trễ phía giọng nói (Gemini Live) cho một lượt hỏi đáp, cấu hình y hệt app. */
import { test } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { buildLiveConnectConfig } from "../src/voice/config";
import { handleToolCall } from "../src/voice/toolCalls";
const env = Object.fromEntries(fs.readFileSync(path.resolve(__dirname, "../../../.env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.split("=")[0], l.slice(l.indexOf("=") + 1).trim()]));
const QUESTIONS = process.env.Q ? [process.env.Q] : ["Vì sao trời mưa?", "Con ếch lớn lên như thế nào?", "3 cộng 2 bằng mấy?", "Hình tam giác có mấy cạnh?", "Vì sao có ngày và đêm?"];
test("live turn usage", async () => {
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } });
  const out: unknown[] = [];
  for (const q of QUESTIONS) {
    let usage: any = null; let firstAudio: number | null = null; let audioBytes = 0; let tools = 0; let t0 = 0; let text = "";
    await new Promise<void>(async (resolve) => {
      const s = await ai.live.connect({ model: "gemini-3.8-live", config: buildLiveConnectConfig({}), callbacks: {
        onmessage: (m: any) => { const sc = m.serverContent;
          for (const p of sc?.modelTurn?.parts ?? []) if (p.inlineData) { firstAudio ??= Date.now() - t0; audioBytes += Buffer.from(p.inlineData.data, "base64").length; }
          if (sc?.outputTranscription?.text) text += sc.outputTranscription.text;
          if (m.usageMetadata) (usage ??= []).push({ p: m.usageMetadata.promptTokenCount, r: m.usageMetadata.responseTokenCount, th: m.usageMetadata.thoughtsTokenCount, pa: m.usageMetadata.promptTokensDetails?.find((d: any) => d.modality === "AUDIO")?.tokenCount, pt: m.usageMetadata.promptTokensDetails?.find((d: any) => d.modality === "TEXT")?.tokenCount });
          if (m.toolCall) { tools += m.toolCall.functionCalls.length; handleToolCall(m.toolCall, { showVisual: () => {}, focusStep: () => {} }, (r: any) => s.sendToolResponse({ functionResponses: r })); } },
        onerror: () => {}, onclose: () => {} } });
      t0 = Date.now(); s.sendRealtimeInput({ text: q });
      setTimeout(() => { s.close(); resolve(); }, 25000);
    });
    const row = { question: q, firstAudioMs: firstAudio, audioSeconds: +(audioBytes / 2 / 24000).toFixed(1), toolCalls: tools, usage, chars: text.length };
    console.log(JSON.stringify(row)); out.push(row);
  }
  fs.mkdirSync(path.resolve(__dirname, "results"), { recursive: true });
  fs.writeFileSync(path.resolve(__dirname, "results/live-usage.json"), JSON.stringify(out, null, 2));
}, 600000);
