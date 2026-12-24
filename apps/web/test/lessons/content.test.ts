// @vitest-environment node
import { describe, expect, it } from "vitest";
import { lessonSchema } from "@proannie/contracts";
import { PICTURE_KEYS } from "../../../../packages/edukit/src/pictures/keys";
import { COMMON, isDraft, lessonLines, lessonsFor, missingClips } from "@/lessons";
import { CAT_GUIDE, HOUSE_GUIDE } from "@/howto/drawGuides";
import { finalizeGuide } from "@/howto/finalize";
import { star } from "./fixtures";
import { STAR_GUIDE } from "@/howto/mockGuides";

const all = lessonsFor(false);
const FORBIDDEN = /đúng rồi|chuẩn rồi|nhanh lên|sai rồi/i;
/** Lời khen chỉ nói về nỗ lực; Annie không thấy kết quả. */
const CLAIM = /khéo|gọn gàng|cẩn thận|sẵn sàng|nhẹ tay/i;

describe("ba bài mẫu", () => {
  it("production chỉ nạp bài đã đạt; dev nạp cả nháp", () => {
    expect(all.map((l) => l.id)).toEqual(["cat", "house", "star"]);
    expect(lessonsFor(true)).toEqual(all.filter((l) => !isDraft(l) && !missingClips(l).length));
  });
  it.each(all.map((l) => [l.id, l] as const))("%s hợp lệ, có tranh, không chê/giục/khẳng định", (_id, l) => {
    expect(lessonSchema.safeParse(l).error).toBeUndefined();
    const pics = [l.picture, ...l.materials.map((m) => m.picture), ...l.steps.map((s) => s.picture)];
    for (const p of pics) expect(PICTURE_KEYS).toContain(p);
    for (const line of lessonLines(l)) expect(line).not.toMatch(FORBIDDEN);
    for (const s of l.steps) expect(s.praise).not.toMatch(CLAIM);
  });
  it("lessonLines gồm mọi câu sẽ đọc", () => {
    const l = star;
    const lines = lessonLines(l);
    expect(lines).toEqual(expect.arrayContaining([l.intro, l.ending, l.materials[0]!.say, l.steps[0]!.say, ...l.steps[0]!.hints, l.steps[6]!.praise]));
  });
  it("bài sao gộp 10 bước hình còn 7", () => {
    const steps = star.steps.map((s) => (s.show.type === "guide" ? s.show.step : -1));
    expect(steps).toEqual([0, 2, 3, 4, 6, 7, 9]);
    expect(steps.at(-1)).toBe(STAR_GUIDE.steps.length - 1);
  });
  it("bài nào cũng là việc ngồi tại bàn, có hình cho từng bước", () => {
    expect(all.every((l) => l.kind === "hands")).toBe(true);
    const guides = { cat: CAT_GUIDE, house: HOUSE_GUIDE, star: STAR_GUIDE };
    for (const l of all) {
      const g = finalizeGuide(guides[l.id as keyof typeof guides])!;
      const last = l.steps.at(-1)!.show;
      expect(last).toMatchObject({ type: "guide", guideId: l.id, step: g.steps.length - 1 });
    }
  });
  it("câu chung không giục", () => {
    for (const s of Object.values(COMMON)) expect(s).not.toMatch(FORBIDDEN);
    expect(COMMON.hello).toMatch(/máy/);
  });
});
