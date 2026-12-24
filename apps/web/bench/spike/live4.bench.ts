// @vitest-environment node
/** BẢN THỬ A: Gemini Live, 4 lượt: vẽ → kể liền một mạch → đố → khen. Câu đệm coi như file thu sẵn. */
import { test } from "vitest";
import { GoogleGenAI } from "@google/genai";
import { quizResultMessage, type VisualPlan } from "@proannie/contracts";
import { buildLiveConnectConfig } from "../../src/voice/config";
import { ANNIE_SYSTEM_INSTRUCTION } from "../../src/voice/persona";
import { Story } from "../../src/voice/story";
import { handleToolCall } from "../../src/voice/toolCalls";
import { env, save, wait } from "./env";
const OLD = 'Sau khi gọi, nói đúng MỘT câu mở đầu ngắn như "Để Annie vẽ cho bé xem nhé!" rồi DỪNG. Chưa kể bước nào.';
const persona = ANNIE_SYSTEM_INSTRUCTION.replace("# Câu đố cuối lượt", `- Khi nhận "[Kể hết: 1. X 2. Y …]": kể LIỀN MỘT MẠCH mọi bước theo đúng thứ tự, mỗi bước đúng một câu và dùng lại các từ của bước đó. Hết bước cuối thì DỪNG, không đố, không hỏi, không gọi show_visual.\n\n# Câu đố cuối lượt`);
const n = (l: any[] | undefined, m: string) => (l ?? []).filter((d) => d.modality === m).reduce((a, d) => a + d.tokenCount, 0);
const cost = (u: any, all: boolean) => {
  const ai = n(u.promptTokensDetails, "AUDIO"), ao = n(u.responseTokensDetails, "AUDIO"), th = u.thoughtsTokenCount ?? 0;
  const ti = all ? u.promptTokenCount - ai : n(u.promptTokensDetails, "TEXT"), to = all ? (u.responseTokenCount ?? 0) - ao : 0;
  return (ti * 0.75 + ai * 3 + ao * 12 + (to + th) * 4.5) / 1e6;
};
async function run(question: string) {
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } });
  let plan: VisualPlan | null = null, closed = "", tools = 0;
  const usage: any[] = [];
  let seg = { text: "", audio: 0, until: 0, first: 0, done: false, last: Date.now() };
  const s = await ai.live.connect({ model: "gemini-3.8-live", config: { ...buildLiveConnectConfig({}), systemInstruction: persona }, callbacks: {
    onmessage: (m: any) => {
      const sc = m.serverContent; seg.last = Date.now();
      for (const p of sc?.modelTurn?.parts ?? []) if (p.inlineData?.data) { const sec = Buffer.from(p.inlineData.data, "base64").length / 48000; seg.first ||= Date.now(); seg.audio += sec; seg.until = Math.max(seg.until, Date.now()) + sec * 1000; }
      seg.text += sc?.outputTranscription?.text ?? "";
      if (seg.audio && (sc?.generationComplete || sc?.turnComplete)) seg.done = true;
      if (m.usageMetadata) usage.push(m.usageMetadata);
      if (m.toolCall) { tools++; handleToolCall(m.toolCall, { showVisual: (p) => void (plan = p), focusStep: () => {} }, (r: any) => s.sendToolResponse({ functionResponses: r })); }
    }, onerror: () => {}, onclose: (e: any) => void (closed = `${e?.code} ${e?.reason}`) } });
  const say = async (text: string) => {
    seg = { text: "", audio: 0, until: 0, first: 0, done: false, last: Date.now() };
    const at = Date.now(); s.sendRealtimeInput({ text });
    while (!closed && Date.now() - at < 60000) { await wait(40); if (seg.done && Date.now() >= seg.until + 700) break; if (seg.audio && Date.now() > Math.max(seg.last, seg.until) + 5000) break; }
    return { text: seg.text.trim(), firstMs: seg.first ? seg.first - at : null, sec: +seg.audio.toFixed(1) };
  };
  const open = await say(question);
  const p = plan as VisualPlan | null;
  const told = p?.steps ? await say(`[Kể hết: ${p.steps.map((x, i) => `${i + 1}. ${x}`).join(" ")}]`) : open;
  const seen: number[] = [];
  let quiz: any = null, praise: any = null;
  if (p) {
    const story = new Story(p); story.follow(open.text); const words = ("Mở đầu. " + told.text).split(" ");
    for (let i = 1; i <= words.length; i++) { const k = story.follow(words.slice(0, i).join(" ")); if (k) seen.push(k); }
    if (p.quiz) { quiz = await say(`[Hỏi lại: ${p.quiz.question}]`); praise = await say(quizResultMessage(p.quiz.answer, true)); }
  }
  await wait(1000); s.close();
  return { question, steps: p?.steps ?? [], followed: seen, turns: usage.length, tools, low: +usage.reduce((a, u) => a + cost(u, false), 0).toFixed(4), high: +usage.reduce((a, u) => a + cost(u, true), 0).toFixed(4), told, quiz, praise, closed };
}
test("live4", async () => {
  const r = await Promise.allSettled(["Vì sao trời mưa?", "Con ếch lớn lên như thế nào?", "3 cộng 2 bằng mấy?", "Hình tam giác có mấy cạnh?", "Vì sao có ngày và đêm?"].map(run));
  save("live5", r.map((x) => (x.status === "fulfilled" ? x.value : String(x.reason))));
}, 120000);
