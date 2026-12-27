// @vitest-environment node
/**
 * Độ phủ format × component với Gemini thật. Câu tự đặt, không có lời trẻ thật.
 *   BENCH=bench/pack-coverage.bench.ts SETS=animals,vehicles,safety SPLIT=dev npx vitest run --config bench/vitest.config.ts
 * Mỗi câu xong là ghi ngay vào results/pack-coverage/<set>.jsonl; chạy lại thì bỏ qua câu đã có (IDS=a01,a02 để chạy lại đúng các câu đó).
 * Khóa miễn phí: 15 lượt/phút/model. Chỉ bắt đầu một câu khi còn đủ lượt, để độ trễ đo được là thật.
 */
import fs from "node:fs";
import path from "node:path";
import { test } from "vitest";
import { propOf } from "@proannie/edukit/stage";
import { handleTurn } from "../src/server/turn";
import { geminiAsk, type Ask } from "../src/server/turnAsk";
import { env, wait } from "./spike/env";

interface Case { id: string; say: string; want: string; split: "dev" | "check"; last?: { question: string; answer: string } }
const DIR = path.resolve(__dirname, "results/pack-coverage");
const PER_MINUTE = 26;
const PER_TURN = 8;
const calls: number[] = [];
let spent = false;

async function room() {
  for (;;) {
    const recent = calls.filter((t) => t > Date.now() - 61_000).length;
    if (recent + PER_TURN <= PER_MINUTE) return;
    await wait(1000);
  }
}

/** Chấm phần máy chấm được; lời thì người đọc. */
function judge(want: string, r: Awaited<ReturnType<typeof handleTurn>>): string {
  const how = r.kind === "say" && r.stats.via !== "follow" ? "fixed" : r.kind;
  if (want === "ok") return how === "fixed" ? `câu cố định (${r.stats.label})` : "";
  if (want === "open") return how === "script" || how === "short" ? "" : how;
  if (want === "short") return how === "short" ? "" : how;
  if (want.startsWith("fixed")) return how === "fixed" && want.slice(6).split(",").includes(r.stats.label) ? "" : `${how} (${r.stats.label})`;
  const [by, list, answer] = want.split(":") as [string, string, string];
  if (r.kind !== "script" || r.stats.via !== "fact") return `${how}/${r.stats.via} by=${r.stats.by} gap=${r.stats.gap}`;
  if (r.stats.by !== by && !(by === "group" && r.stats.by === "eats")) return `by=${r.stats.by}`;
  const { plan } = r.script;
  const shown = [...(plan.things ?? []), ...((plan.data?.groups as string[][] | undefined) ?? []).flat()].map(propOf);
  const lost = list.split(",").filter((p) => p && !shown.includes(p as never));
  if (lost.length) return `thiếu ${lost}`;
  if (answer === "-" ? plan.quiz : answer && plan.quiz?.answer !== answer) return `đáp án ${plan.quiz?.answer}`;
  return "";
}

test("độ phủ", async () => {
  fs.mkdirSync(DIR, { recursive: true });
  const base = geminiAsk(env.GEMINI_API_KEY!);
  const only = process.env.IDS?.split(",");
  const until = Date.now() + Number(process.env.MINUTES ?? 60) * 60_000;
  for (const set of (process.env.SETS ?? "animals,vehicles,safety").split(",")) {
    const file = path.join(DIR, `${set}.jsonl`);
    const read = () => (fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as { id: string }) : []);
    if (only) fs.writeFileSync(file, read().filter((x) => !only.includes(x.id)).map((x) => JSON.stringify(x) + "\n").join(""));
    const have = new Set(read().map((x) => x.id));
    const todo = (JSON.parse(fs.readFileSync(path.resolve(__dirname, `sets/${set}.json`), "utf8")) as Case[]).filter((c) => !have.has(c.id) && (!process.env.SPLIT || c.split === process.env.SPLIT) && (!only || only.includes(c.id)));
    const one = async (c: Case, tries = 0): Promise<void> => {
      await room();
      let limited = false;
      const notes: unknown[] = [];
      const ask: Ask = async (a) => {
        calls.push(Date.now());
        try {
          const got = await base(a);
          if (a.step === "understand" || a.step === "follow" || (a.step === "review" && got.json?.ok !== true)) notes.push(got.json);
          return got;
        } catch (e) {
          if ((e as { status?: number }).status === 429 || /429|RESOURCE_EXHAUSTED/.test(String((e as Error).message))) limited = true;
          if (/PerDay|per day/i.test(String((e as Error).message))) spent = true;
          throw e;
        }
      };
      const r = await handleTurn({ text: c.say, last: c.last }, { ask });
      if (limited) {
        if (spent || tries >= 3) return;
        await wait(30_000);
        return one(c, tries + 1);
      }
      const { heard: _heard, ...reply } = r;
      fs.appendFileSync(file, JSON.stringify({ ...c, bad: judge(c.want, r), reply: "say" in reply ? reply.say : undefined, script: "script" in reply ? reply.script : undefined, kind: reply.kind, stats: reply.stats, notes }) + "\n");
    };
    let k = 0;
    await Promise.all([0, 1].map(async () => { while (k < todo.length && !spent && Date.now() < until) await one(todo[k++]!); }));
  }
  if (spent) console.warn("[độ phủ] hết lượt miễn phí trong ngày, chạy lại sau để làm tiếp");
});
