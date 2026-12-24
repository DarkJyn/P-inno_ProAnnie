// @vitest-environment node
/** BẢN THỬ C: đọc (Gemini TTS) rồi nghe lại (Flash-Lite chép lời). */
import { test } from "vitest";
import { env, save } from "./env";
const H = { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY! };
async function tts(text: string) {
  const t0 = Date.now();
  const r = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", { method: "POST", headers: H, signal: AbortSignal.timeout(50000), body: JSON.stringify({ model: "gemini-3.8-flash-lite-tts", input: [{ type: "user_input", content: [{ type: "text", text }] }], response_format: { type: "audio" }, generation_config: { speech_config: [{ voice: "Leda" }] } }) });
  const j: any = await r.json(); const data = (j.steps ?? []).flatMap((s: any) => s.content ?? []).find((x: any) => x.data)?.data;
  return { text, status: r.status, ms: Date.now() - t0, sec: data ? +(Buffer.from(data, "base64").length / 48000).toFixed(1) : null, usage: j.usage, err: data ? undefined : JSON.stringify(j).slice(0, 300), data };
}
test("speech", async () => {
  const [q, a] = await Promise.all([tts("Vì sao trời mưa?"), tts("Mặt Trời làm nước nóng lên. Hơi nước bay lên cao rồi gom lại thành mây.")]);
  let hear: any = null;
  if (q!.data) { const t0 = Date.now(); const b = Buffer.from(q!.data, "base64"); const wav = b.toString("latin1", 0, 4) === "RIFF";
    if (wav) { const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", { method: "POST", headers: H, signal: AbortSignal.timeout(20000), body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Chép đúng lời nói tiếng Việt trong đoạn âm thanh. Chỉ trả lời chép." }, { inlineData: { mimeType: "audio/wav", data: q!.data } }] }] }) }); const j: any = await r.json(); hear = { status: r.status, ms: Date.now() - t0, text: j.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join(""), usage: j.usageMetadata }; } }
  save("speech", { tts: [q, a].map((x) => ({ ...x, data: undefined })), hear });
}, 90000);
