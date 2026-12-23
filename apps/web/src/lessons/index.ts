/** Kho bài Annie làm cùng bé. Thêm bài: viết file dữ liệu, thêm vào ALL, chạy test/lessons. */
import type { Lesson } from "@proannie/contracts";
import { BIKE_LESSON } from "./bike";
import { FOOTBALL_LESSON } from "./football";
import { STAR_LESSON } from "./star";

import { COMMON } from "./common";

export { COMMON };

const ALL: readonly Lesson[] = [STAR_LESSON, FOOTBALL_LESSON, BIKE_LESSON];

export const isDraft = (l: Lesson): boolean => l.review.status === "draft";

/** Production: bài xanh đã đạt kiểm tra; bài vàng chỉ khi đã có người duyệt. Dev: tất cả. */
export function lessonsFor(production: boolean): Lesson[] {
  if (!production) return [...ALL];
  return ALL.filter((l) => l.review.status === "reviewed" || (l.risk === "green" && l.review.status === "auto"));
}

/** Mọi câu của bài sẽ được đọc thành tiếng. */
export function lessonLines(l: Lesson): string[] {
  return [l.intro, ...l.materials.map((m) => m.say), ...l.steps.flatMap((s) => [s.say, ...s.hints, s.praise]), l.ending];
}

/** Mọi câu cần thu sẵn (không trùng), kể cả câu chào ghép với lời mở bài. */
export function allSpokenLines(): string[] {
  return [...new Set([...Object.values(COMMON), ...ALL.flatMap((l) => [`${COMMON.hello} ${l.intro}`, ...lessonLines(l)])])];
}
