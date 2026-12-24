// @vitest-environment node
/** Hình học của bài làm trên bàn: tranh nằm giữa trang, giấy gấp đủ bước và không dài ra. */
import { describe, expect, it } from "vitest";
import { poseAt } from "@/world/desk/board/folding";
import { boundsOfGuide, strokesFor, type InkStroke } from "@/world/desk/board/strokes";
import { guideById } from "@/world/deskShot";

const spanX = (list: InkStroke[]) => {
  const xs = list.flatMap((s) => s.pts.map((p) => p[0]));
  return [Math.min(...xs), Math.max(...xs)] as const;
};

describe("bài vẽ trên sổ", () => {
  it.each(["cat", "house"])("%s: hình của bước đầu nằm giữa trang theo chiều ngang", (id) => {
    const guide = guideById(id)!;
    const [a, b] = spanX(strokesFor(guide, 0, 0).fresh);
    const box = boundsOfGuide(guide);
    expect(Math.abs((a + b) / 2 - (box.x + box.w / 2))).toBeLessThan(3);
  });

  it("bức tường của ngôi nhà to như lời Annie: hơn nửa chiều ngang và chiều cao của tranh", () => {
    const guide = guideById("house")!;
    const wall = strokesFor(guide, 0, 0).fresh;
    const [a, b] = spanX(wall);
    const ys = wall.flatMap((s) => s.pts.map((p) => p[1]));
    const box = boundsOfGuide(guide);
    expect((b - a) / box.w).toBeGreaterThan(0.5);
    expect((Math.max(...ys) - Math.min(...ys)) / box.h).toBeGreaterThan(0.6);
  });

  it("mọi nét nằm trọn trong khung của tranh", () => {
    for (const id of ["cat", "house"]) {
      const guide = guideById(id)!;
      const box = boundsOfGuide(guide);
      const [a, b] = spanX(strokesFor(guide, 0, guide.steps.length - 1).fresh);
      expect(a).toBeGreaterThanOrEqual(box.x - 1.5);
      expect(b).toBeLessThanOrEqual(box.x + box.w + 1.5);
    }
  });
});

describe("giấy gấp ngôi sao", () => {
  it("mỗi bước hình bắt đầu đúng chỗ bước trước dừng lại", () => {
    for (let k = 1; k < 10; k++) {
      const start = poseAt(k, 0).pose;
      const before = poseAt(k - 1, 1).pose;
      start.angle.forEach((a, j) => expect(a).toBeCloseTo(before.angle[j]!, 5));
      start.dents.forEach((d, j) => expect(d).toBeCloseTo(before.dents[j]!, 5));
    }
  });
});
