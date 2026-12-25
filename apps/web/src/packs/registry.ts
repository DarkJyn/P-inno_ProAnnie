/** Danh sách gói có trong ứng dụng. Thêm gói mới: thêm một dòng vào PACKS. */
import { sentencesOf } from "@/lessons/voice";
import coreClips from "./clips.json";
import { nature } from "./nature";
import type { PackId, TopicPack } from "./types";

export const PACKS: readonly TopicPack[] = [nature];
export const DEFAULT_PACKS: readonly PackId[] = ["nature"];

/** Bỏ mã lạ, giữ thứ tự registry; không còn gói nào thì về mặc định. */
export function packsOf(ids: readonly string[] | undefined, all: readonly TopicPack[] = PACKS): TopicPack[] {
  const picked = all.filter((p) => ids?.includes(p.id));
  return picked.length ? picked : all.filter((p) => DEFAULT_PACKS.includes(p.id));
}

export const wordsOf = (packs: readonly TopicPack[]): Record<string, string> => Object.assign({}, ...packs.map((p) => p.words));

/** Mọi câu của gói cần thu tiếng, tách từng câu. */
export function packLines(p: TopicPack): string[] {
  const lessons = Object.values(p.lessons).flatMap((l) => [l.opener, ...l.segments, l.plan.quiz?.question ?? "", l.praise, l.hint]);
  const games = Object.values(p.games ?? {}).flatMap((g) => [g.opener, ...g.rounds.flatMap((r) => [r.question, r.praise, r.hint]), g.ending]);
  return [...new Set([p.hello, p.invite, ...lessons, ...games].flatMap(sentencesOf))];
}

/** Câu → file tiếng thu sẵn, của lõi và mọi gói. */
export function allClips(all: readonly TopicPack[] = PACKS): Record<string, string> {
  return Object.assign({}, coreClips.clips, ...all.map((p) => p.clips.clips));
}
