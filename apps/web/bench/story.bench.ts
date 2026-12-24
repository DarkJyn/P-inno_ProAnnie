// @vitest-environment node
/**
 * Đo token và chi phí Gemini Live cho một câu hỏi trọn vẹn THEO NHỊP CỦA APP (voice/story.ts): mở đầu → mời kể từng
 * bước → câu đệm → câu đố → bé chọn đúng. Tiếng không phát ra loa nhưng vẫn chờ đúng thời lượng như app.
 * Chạy: BENCH=bench/story.bench.ts npx vitest run --config bench/vitest.config.ts   (tốn hạn mức Gemini thật)
 */
import { test } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { GoogleGenAI } from "@google/genai";
import { quizResultMessage, type VisualPlan } from "@proannie/contracts";
import { buildLiveConnectConfig, liveModelFromEnv } from "../src/voice/config";
import { Story } from "../src/voice/story";
import { handleToolCall } from "../src/voice/toolCalls";

const env = Object.fromEntries(
  fs.readFileSync(path.resolve(__dirname, "../../../.env.local"), "utf8").split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
/** Mỗi mảng con = một phiên; các phiên chạy song song (token không phụ thuộc nhau, chỉ độ trễ có thể nhỉnh hơn). */
const SESSIONS = process.env.Q
  ? [process.env.Q.split("|")]
  : [["Vì sao trời mưa?"], ["Con ếch lớn lên như thế nào?"], ["3 cộng 2 bằng mấy?"], ["Hình tam giác có mấy cạnh?"], ["Vì sao có ngày và đêm?", "Cây lớn lên như thế nào?"]];
/** USD / 1M token (gemini-3.8-live, trang giá đọc 2026-12-24). */
const PRICE = { textIn: 0.75, audioIn: 3, textOut: 4.5, audioOut: 12 };
const TURN_CLOSE_MS = 700;
const QUIET_MS = 5000;
const FIRST_MS = 20_000;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const count = (list: any[] | undefined, modality: string) => (list ?? []).filter((d) => d.modality === modality).reduce((n, d) => n + (d.tokenCount ?? 0), 0);

/** Tổng token Google báo lớn hơn phần chi tiết theo loại. `all` = tính cả phần chênh theo giá chữ; không thì chỉ tính phần có chi tiết. */
function costOf(u: any, all: boolean): number {
  const audioIn = count(u.promptTokensDetails, "AUDIO");
  const audioOut = count(u.responseTokensDetails, "AUDIO");
  const textIn = all ? (u.promptTokenCount ?? 0) - audioIn : count(u.promptTokensDetails, "TEXT");
  const textOut = (all ? (u.responseTokenCount ?? 0) - audioOut : count(u.responseTokensDetails, "TEXT")) + (u.thoughtsTokenCount ?? 0);
  return (textIn * PRICE.textIn + audioIn * PRICE.audioIn + textOut * PRICE.textOut + audioOut * PRICE.audioOut) / 1e6;
}

test("story turn usage", async () => {
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY, httpOptions: { apiVersion: "v1beta" } });
  const model = liveModelFromEnv(env);
  const rows: any[] = [];
  const file = path.resolve(__dirname, "results/story-usage.json");
  const runSession = async (questions: string[], session: number) => {
    let usage: any[] = [];
    let plan: VisualPlan | null = null;
    let tools = 0;
    let closed: string | null = null;
    let seg = { audio: 0, playedUntil: 0, firstAt: 0, done: false, turnDone: false, text: "", last: Date.now() };
    const fresh = () => (seg = { audio: 0, playedUntil: 0, firstAt: 0, done: false, turnDone: false, text: "", last: Date.now() });
    const s = await ai.live.connect({
      model,
      config: buildLiveConnectConfig({}),
      callbacks: {
        onmessage: (m: any) => {
          const sc = m.serverContent;
          seg.last = Date.now();
          for (const p of sc?.modelTurn?.parts ?? []) {
            if (!p.inlineData?.data) continue;
            const sec = Buffer.from(p.inlineData.data, "base64").length / 2 / 24000;
            seg.firstAt ||= Date.now();
            seg.audio += sec;
            seg.playedUntil = Math.max(seg.playedUntil, Date.now()) + sec * 1000;
          }
          if (sc?.outputTranscription?.text) seg.text += sc.outputTranscription.text;
          if (seg.audio && sc?.generationComplete) seg.done = true;
          if (seg.audio && sc?.turnComplete) seg.done = seg.turnDone = true;
          if (m.usageMetadata) usage.push(m.usageMetadata);
          if (m.toolCall) {
            tools += m.toolCall.functionCalls.length;
            handleToolCall(m.toolCall, { showVisual: (p) => void (plan = p), focusStep: () => {} }, (r: any) => s.sendToolResponse({ functionResponses: r }));
          }
        },
        onerror: (e: any) => (closed = `error ${e?.message ?? ""}`),
        onclose: (e: any) => (closed ??= `close ${e?.code} ${e?.reason ?? ""}`),
      },
    });
    /** Hết đoạn: server sinh xong và loa đọc hết; hoặc im quá lâu. false = không có tiếng. */
    const segmentEnd = async (): Promise<boolean> => {
      const t0 = Date.now();
      while (!closed) {
        await wait(40);
        const now = Date.now();
        if (seg.done && now >= seg.playedUntil) {
          if (!seg.turnDone) await wait(TURN_CLOSE_MS);
          return true;
        }
        if (seg.audio ? now > Math.max(seg.last, seg.playedUntil) + QUIET_MS : now - t0 > FIRST_MS) return seg.audio > 0;
      }
      return false;
    };
    for (const [i, question] of questions.entries()) {
      usage = [];
      plan = null;
      tools = 0;
      const segments: any[] = [];
      const say = async (name: string, text: string) => {
        fresh();
        const at = Date.now();
        s.sendRealtimeInput({ text });
        const ok = await segmentEnd();
        segments.push({ name, ok, firstAudioMs: seg.firstAt ? seg.firstAt - at : null, audioSeconds: +seg.audio.toFixed(1), text: seg.text.trim() });
      };
      const began = Date.now();
      await say("hỏi", question);
      const p = plan as VisualPlan | null;
      if (p) {
        const story = new Story(p);
        story.follow(seg.text);
        for (let cue = story.next(); cue && !closed; cue = story.next()) {
          await wait(cue.restMs);
          await say(cue.message.slice(1, cue.message.indexOf(":")), cue.message);
          story.follow(seg.text);
        }
        if (p.quiz && !closed) await say("bé chọn đúng", quizResultMessage(p.quiz.answer, true));
      }
      await wait(1500); // usageMetadata cuối có thể tới sau
      const row = { session, question, nthInSession: i + 1, steps: p?.steps?.length ?? 0, quiz: !!p?.quiz, toolCalls: tools, usdLow: +usage.reduce((n, u) => n + costOf(u, false), 0).toFixed(5), usdHigh: +usage.reduce((n, u) => n + costOf(u, true), 0).toFixed(5), turns: usage.length, seconds: Math.round((Date.now() - began) / 1000), closed, segments, usage };
      rows.push(row);
      fs.writeFileSync(file, JSON.stringify({ model, price: PRICE, rows }, null, 2));
      console.log(JSON.stringify({ ...row, usage: undefined, segments: segments.map((x) => `${x.name}:${x.ok ? "" : "HỎNG "}${x.firstAudioMs}ms/${x.audioSeconds}s`) }));
      if (closed) break;
    }
    s.close();
  };
  const ends = await Promise.allSettled(SESSIONS.map(runSession));
  rows.sort((a, b) => a.session - b.session || a.nthInSession - b.nthInSession);
  fs.writeFileSync(file, JSON.stringify({ model, price: PRICE, rows }, null, 2));
  const failed = ends.flatMap((e) => (e.status === "rejected" ? [String(e.reason)] : []));
  if (failed.length) throw new Error(failed.join("; "));
}, 300_000);
