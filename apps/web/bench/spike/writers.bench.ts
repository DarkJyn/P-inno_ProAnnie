// @vitest-environment node
/** BẢN THỬ F: so model viết bài tức thời trên câu mới; cùng prompt, cùng bộ duyệt. Hỏng thì ghi lại, không thử lại. */
import { test } from "vitest";
import { compileStage } from "@proannie/edukit/stage";
import { geminiAsk, handleTurn, type Ask } from "../../src/server/turn";
import { env, save, wait } from "./env";
const QS = ["sao có gió", "nước biển sao mặn", "sao mùa đông lạnh", "vì sao lá cây màu xanh", "sao trời màu xanh", "sương mù là gì"];
test("writers", async () => {
  const base = geminiAsk(env.GEMINI_API_KEY!); const out: any[] = [];
  await Promise.all(["", "gemini-3.6-flash", "gemini-3.8-flash"].map(async (model) => { for (const q of QS) {
    const used: string[] = [];
    // chỉ đo phần viết + duyệt; nhãn cho sẵn để đỡ tốn lượt
    const ask: Ask = async (a) => { if (a.system.startsWith("Bạn phân loại")) return { json: { label: "in_pack", id: "none" }, usd: 0 }; for (let k = 0; ; k++) try { const w = a.system.startsWith("Bạn là Annie"); const r = await base({ ...a, model: w && model ? model : undefined }); used.push(w ? "w" : "r:" + JSON.stringify(r.json)); return r; } catch (e) { used.push(String((e as any)?.status ?? e).slice(0, 60)); if (k >= 2) throw e; await wait(5000); } };
    const r = await handleTurn({ text: q }, ask); const st = r.kind === "script" ? compileStage(r.script.plan) : null;
    out.push({ model: model || "flash-lite", q, ms: r.stats.ms, usd: r.stats.usd, used, stage: st?.stage, quiz: st?.quiz?.mode, text: r.kind === "script" ? [r.script.opener, ...r.script.segments, `? ${r.script.plan.quiz?.question} = ${r.script.plan.quiz?.answer}`].join(" / ") : r.kind === "say" ? r.say : "" }); save("writers", out);
  } }));
}, 100000);
