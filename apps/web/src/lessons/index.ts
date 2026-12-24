/** Kho bài Annie làm cùng bé: chỉ việc NGỒI TẠI BÀN trước màn hình (chủ dự án chọn 2026-12-23). Thêm bài: viết file dữ liệu, thêm vào ALL, chạy test/lessons. */
import type { Lesson } from "@proannie/contracts";
import { COMMON, GUIDES } from "./common";
import { CAT_LESSON, HOUSE_LESSON } from "./drawing";
import { STAR_LESSON } from "./star";
import { sentencesOf } from "./voice";
import manifest from "./clips.json";

export { COMMON };

const ALL: readonly Lesson[] = [CAT_LESSON, HOUSE_LESSON, STAR_LESSON];

export const isDraft = (l: Lesson): boolean => l.review.status === "draft";

/** Production: bài xanh đã đạt kiểm tra, bài vàng chỉ khi đã có người duyệt, và đủ tiếng thu sẵn. Dev: tất cả. */
export function lessonsFor(production: boolean): Lesson[] {
  if (!production) return [...ALL];
  return ALL.filter((l) => (l.review.status === "reviewed" || (l.risk === "green" && l.review.status === "auto")) && !missingClips(l).length);
}

/** Câu của bài (kể cả câu dùng chung) chưa thu tiếng: Annie sẽ đổi sang giọng máy, hoặc im, giữa bài. */
export function missingClips(l: Lesson): string[] {
  const clips = manifest.clips as Record<string, string>;
  const lines = [`${COMMON.hello} ${l.intro}`, `${COMMON.helloTalk} ${l.intro}`, ...lessonLines(l), ...Object.values(COMMON)];
  return [...new Set(lines.flatMap(sentencesOf))].filter((s) => !clips[s]);
}

/** Mọi câu của bài sẽ được đọc thành tiếng. */
export function lessonLines(l: Lesson): string[] {
  return [l.intro, ...l.materials.map((m) => m.say), ...l.steps.flatMap((s) => [s.say, ...s.hints, s.praise]), l.ending];
}

/** Mọi câu cần thu sẵn (không trùng), kể cả câu chào ghép với lời mở bài. */
export function allSpokenLines(): string[] {
  return [...new Set([...Object.values(COMMON), ...Object.values(GUIDES), ...ALL.flatMap((l) => [`${COMMON.hello} ${l.intro}`, `${COMMON.helloTalk} ${l.intro}`, ...lessonLines(l)])])];
}
