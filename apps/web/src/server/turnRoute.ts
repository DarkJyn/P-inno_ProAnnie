/** Chọn đường trả lời, thuần code. Nhãn an toàn luôn đứng trước mọi thứ gói có. */
import type { VisualPlan } from "@proannie/contracts";
import type { LineKey } from "@/packs/core";
import type { PackId, TopicPack } from "@/packs/types";
import { buildFact } from "./turnFact";
import type { SafetyLabel, TurnContext } from "./turnSafety";
import type { Understood } from "./turnTopic";

const FROM_DATA: ReadonlySet<string> = new Set(["eats", "stages", "group"]);

export type Gap = "missing" | "no_data";
export type Move =
  | { go: "fixed"; line: LineKey }
  | { go: "lesson"; pack: PackId; id: string }
  | { go: "follow" }
  /** Ghép được từ dữ liệu gói. */
  | { go: "fact"; plan: VisualPlan; facts: string[] }
  /** Câu mở trong gói: model soạn cả cảnh. gap: vì sao không ghép được từ dữ liệu. */
  | { go: "write"; pack: PackId; gap?: Gap }
  | { go: "short"; gap?: Gap };

export function decide({ safety, u, ctx, packs }: { safety: SafetyLabel; u: Understood; ctx: TurnContext; packs: readonly TopicPack[] }): Move {
  if (safety !== "question" && safety !== "animal_life") return { go: "fixed", line: safety };
  const { lesson, ask } = u;
  if (lesson && packs.some((p) => p.id === lesson.pack && Object.hasOwn(p.lessons, lesson.id))) return { go: "lesson", ...lesson };
  if (u.refers && !ask.components.length && !ask.missing.length) return ctx.scene || ctx.last ? { go: "follow" } : { go: "fixed", line: "which" };
  // Ăn gì, lớn lên thế nào, xếp nhóm: cảnh do code dựng từ dữ liệu đã chọn lọc. Sinh nở, chết, ăn thịt nhau thì chỉ nói ngắn.
  if (safety === "animal_life" && !FROM_DATA.has(ask.by)) return { go: "short" };
  const fact = buildFact(ask, packs);
  if (!("gap" in fact)) return { go: "fact", ...fact };
  if (safety === "animal_life") return { go: "short" };
  return fact.gap === "no_data" && packs.some((p) => p.id === u.topic) ? { go: "write", pack: u.topic, gap: fact.gap } : { go: "short", gap: fact.gap };
}
