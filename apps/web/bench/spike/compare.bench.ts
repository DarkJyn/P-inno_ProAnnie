// @vitest-environment node
/** BẢN THỬ H: cùng câu hỏi với bản đo Live, chạy qua luồng mới; ghi file chấm mù (A/B xáo trộn). */
import fs from "node:fs";
import path from "node:path";
import { test } from "vitest";
import { geminiAsk, handleTurn, type Ask } from "../../src/server/turn";
import { env, pool, save, wait } from "./env";
test("compare", async () => {
  const live = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../results/story-usage.json"), "utf8")).rows as any[];
  const base = geminiAsk(env.GEMINI_API_KEY!); const out: any[] = [];
  const ask: Ask = async (a) => { for (let k = 0; ; k++) try { return await base(a); } catch (e) { if (k >= 3) throw e; await wait(6000); } };
  await pool(live.map((r, i) => [r, i] as const), 3, async ([r, i]) => {
    const t = await handleTurn({ text: r.question }, ask);
    const neu = t.kind === "script" ? [t.script.opener, ...t.script.segments, `[đố] ${t.script.plan.quiz?.question}`, `[đúng] ${t.script.praise}`] : [t.kind === "say" ? t.say : ""];
    const old = r.segments.filter((s: any) => !/Báo đố/.test(s.name)).map((s: any) => (/Hỏi lại/.test(s.name) ? "[đố] " : /chọn/.test(s.name) ? "[đúng] " : "") + s.text);
    out.push({ i, q: r.question, via: t.stats.via, label: t.stats.label, ms: t.stats.ms.total, usd: t.stats.usd, liveLow: r.usdLow, liveHigh: r.usdHigh, newIsA: (i * 7 + 3) % 5 < 3 !== (i % 2 === 0), neu, old });
    save("compare", out.sort((a, b) => a.i - b.i));
  });
}, 75000);
