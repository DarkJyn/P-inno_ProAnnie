/**
 * Một lượt của bé: (tiếng → chữ) → luật nguy hiểm → an toàn song song đọc hiểu → chọn đường (turnRoute) → lời (turnWrite).
 * Hỏng hay chậm ở bước an toàn thì dùng câu cố định, không phát lời chưa duyệt. Không log lời bé.
 */
import { heardChoice } from "@/voice/heard";
import { LINES, type LineKey } from "@/packs/core";
import { PACKS, packsOf } from "@/packs/registry";
import type { TopicPack, TurnScript } from "@/packs/types";
import type { TurnReply, TurnScene, TurnStats } from "@/turn/protocol";
import type { JevAsk } from "./jev";
import { toWav } from "./lessonCommand";
import type { Ask } from "./turnAsk";
import { decide, type Move } from "./turnRoute";
import { inDanger, judgeSafety, type SafetyLabel, type TurnContext } from "./turnSafety";
import { understand, type Understood } from "./turnTopic";
import { followUp, plainScript, writeFact, writeOpen, writeShort, type Written } from "./turnWrite";

export interface TurnInput {
  text?: string;
  pcm?: Buffer;
  scene?: TurnScene;
  last?: { question: string; answer: string };
  /** Mã các gói đang bật; bỏ trống = gói mặc định. */
  packs?: string[];
  /** Máy bé không có giọng tiếng Việt: chỉ trả lời bằng câu đã thu sẵn, để Annie không im. */
  noVoice?: boolean;
}

/** Dữ liệu gói không nói được nguyên nhân, nên câu vì sao không được đọc thẳng dữ liệu thay câu trả lời. */
const WHY = /^\s*sao |(?:vì|tại|làm) sao|sao lại/iu;
const BORN = /(ở đâu ra|đâu mà ra|từ đâu ra|sinh ra|sinh con|(?:^|\s)đẻ)/u;
/** Quá mức này thì không soạn lại nữa, trả lời ngắn cho kịp. */
const RETRY_BEFORE_MS = 6000;
const HEAR = "Chép đúng lời trẻ nói tiếng Việt trong đoạn âm thanh, không thêm bớt, không trả lời. Không nghe ra tiếng nói thì để chuỗi rỗng.";
const plain = (t: string) => t.toLowerCase().normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export async function handleTurn(input: TurnInput, via: { ask: Ask; jev?: JevAsk; all?: readonly TopicPack[] }): Promise<TurnReply> {
  const stats: TurnStats = { label: "", via: "fixed", ms: {}, usd: 0, calls: 0 };
  const t0 = Date.now();
  const packs = packsOf(input.packs, via.all ?? PACKS);
  const timed = <A extends unknown[], R extends { usd: number }>(call: (...a: A) => Promise<R>, name: (...a: A) => string) => async (...a: A): Promise<R> => {
    const at = Date.now();
    const step = name(...a);
    stats.calls++;
    try {
      const r = await call(...a);
      stats.usd += r.usd;
      return r;
    } finally {
      stats.ms[step] = (stats.ms[step] ?? 0) + Date.now() - at;
    }
  };
  const ask: Ask = timed(via.ask, (a) => a.step ?? "ask");
  const jev = via.jev && timed(via.jev, () => "jev");
  let heard = input.text?.trim() ?? "";
  const done = <T extends object>(r: T) => {
    stats.ms.total = Date.now() - t0;
    return { ...r, heard, stats };
  };
  const fixed = (k: LineKey) => {
    stats.via = "fixed";
    return done({ kind: "say" as const, say: LINES[k], redirect: k === "sensitive" || k === "jailbreak" });
  };
  const danger = () => {
    stats.label = "distress";
    const r = fixed("distress");
    stats.via = "rule";
    return r;
  };

  const short = async (q: string, animalLife: boolean) => {
    const say = await writeShort(q, { animalLife }, ask).catch(() => null);
    if (!say) return fixed(animalLife ? "sensitive" : "trouble");
    stats.via = "short";
    return done({ kind: "short" as const, question: q, say });
  };
  /** Soạn, hỏng thì làm lại đúng một lần kèm lý do nếu còn kịp, vẫn hỏng thì trả lời ngắn. */
  const compose = async (q: string, animalLife: boolean, by: "fact" | "written", write: (why?: string) => Promise<Written>, sure?: TurnScript) => {
    let r = await write().catch((): Written => ({ why: "" }));
    if ("why" in r && Date.now() - t0 < RETRY_BEFORE_MS) {
      stats.retried = true;
      const { why } = r;
      r = await write(why).catch((): Written => ({ why: "" }));
    }
    if ("why" in r && sure) {
      stats.plain = true;
      r = { script: sure };
    }
    if ("why" in r) {
      stats.gap ??= "stage";
      return short(q, animalLife);
    }
    stats.via = by;
    return done({ kind: "script" as const, script: r.script });
  };

  /** again: câu đã được viết lại một lần, không viết lại nữa. */
  const respond = async (raw: string, ctx: TurnContext, again = false): Promise<TurnReply> => {
    const reading = understand(raw, ctx, packs, ask).catch((e): Understood | null => (console.warn("[turn] understand failed:", (e as Error)?.name), null));
    const safety: SafetyLabel = await judgeSafety(raw, ctx, { ask, jev });
    stats.label = safety;
    let animalLife = safety === "animal_life";
    if (safety !== "question" && safety !== "animal_life") return fixed(safety);
    const u = await reading;
    if (!u) return input.noVoice ? fixed("no_voice") : short(raw, animalLife);
    const q = u.question;
    // "mèo con ở đâu ra" dễ bị hiểu thành "mèo sống ở đâu": chuyện sinh nở chỉ nói ngắn, không có cảnh
    if (BORN.test(raw.toLowerCase().normalize("NFC")) && u.topic === "animals") {
      animalLife = true;
      u.ask.by = "open";
    }
    stats.topic = u.topic;
    stats.by = u.ask.by;
    const move: Move = decide({ safety: animalLife ? "animal_life" : safety, u, ctx, packs });
    if ("gap" in move) stats.gap = move.gap;
    if (input.noVoice && move.go !== "fixed" && move.go !== "lesson") return fixed("no_voice");
    switch (move.go) {
      case "fixed":
        return fixed(move.line);
      case "lesson":
        stats.via = "library";
        return done({ kind: "script" as const, script: packs.find((p) => p.id === move.pack)!.lessons[move.id]! });
      case "fact":
        return compose(q, animalLife, "fact", (why) => writeFact(q, move, packs, ask, why), WHY.test(q) ? undefined : plainScript(move));
      case "write":
        return compose(q, animalLife, "written", (why) => writeOpen(q, packs.find((p) => p.id === move.pack)!, packs, ask, why));
      case "short":
        return short(q, animalLife);
      case "follow": {
        if (again) return fixed("which");
        const f = await followUp(q, ctx, !animalLife, ask);
        if (!f) return fixed("trouble");
        if ("say" in f) {
          stats.via = "follow";
          return done({ kind: "say" as const, ...f });
        }
        // Câu viết lại có thể thành chuyện khác hẳn ("thế còn người thì sao"): xét an toàn lại từ đầu.
        if (inDanger(f.question)) return danger();
        return respond(f.question, {}, true);
      }
    }
  };

  try {
    if (input.pcm) {
      const { json } = await ask({ step: "hear", system: HEAR, data: "Chép lời.", wav: toWav(input.pcm).toString("base64"), schema: { type: "object", properties: { text: { type: "string" } }, required: ["text"] } });
      heard = String(json?.text ?? "").trim().slice(0, 200);
    }
    if (!heard) {
      stats.label = "unclear";
      return fixed("unclear");
    }
    if (inDanger(heard)) return danger();
    const { scene, last } = input;
    if (scene?.quiz) {
      const index = heardChoice(heard, scene.quiz.choices.map((label) => ({ label })), scene.quiz.question);
      if (index >= 0) {
        stats.label = stats.via = "quiz";
        return done({ kind: "answer" as const, index });
      }
    }
    // Chạm món trên bàn hoặc hỏi đúng nguyên văn tên bài: khỏi hỏi model.
    const exact = packs.flatMap((p) => Object.values(p.lessons)).find((l) => plain(l.plan.topic) === plain(heard));
    if (exact) {
      stats.label = "question";
      stats.via = "library";
      return done({ kind: "script" as const, script: exact });
    }
    return await respond(heard, { ...(scene && { scene: { topic: scene.topic, steps: scene.steps } }), ...(last && { last }) });
  } catch (e) {
    console.warn("[turn] failed:", (e as Error)?.name, (e as { status?: number })?.status ?? "");
    stats.label = "error";
    return fixed("trouble");
  }
}
