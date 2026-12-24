// @vitest-environment node
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { toneless, toneOf } from "@/world/desk/stages/blocks";
import { planTrays } from "@/world/desk/stages/groups";
import { pips } from "@/world/desk/stages/glyphs";
import { isSpawn, pondling } from "@/world/desk/stages/pondlings";

describe("ghép vần", () => {
  it("khối chữ bỏ thanh nhưng giữ mũ, móc, trăng", () => {
    expect(["à", "ấ", "ưở", "ặ", "nh", "đ"].map(toneless)).toEqual(["a", "â", "ươ", "ă", "nh", "đ"]);
  });
  it("dấu rơi đúng chữ của tiếng đã ghép", () => {
    expect(toneOf("nhà", "huyền")).toEqual({ mark: "huyen", letter: 2 });
    expect(toneOf("ba", null)).toBeNull();
  });
});

describe("chấm trên khối số", () => {
  it.each([1, 4, 7, 10, 13, 20])("số %i có đúng từng ấy chấm, không chấm nào chạm nhau", (n) => {
    const { at, r } = pips(n, 1.4, 0.85);
    expect(at).toHaveLength(n);
    for (const [i, a] of at.entries()) for (const b of at.slice(i + 1)) expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(2 * r);
  });
});

describe("đáp án chuyện con ếch", () => {
  const quiz = (question: string, right: string, wrong: string) => ({
    question,
    mode: "props" as const,
    choices: [{ label: right, prop: right, correct: true }, { label: wrong, prop: wrong, correct: false }],
  });
  it("trứng trong chuyện con ếch là ổ trứng ếch, trong chuyện con gà vẫn là trứng gà", () => {
    const frog = quiz("Ếch con lúc nhỏ gọi là gì?", "tadpole", "egg");
    const hen = quiz("Con gà đẻ ra gì?", "egg", "frog");
    expect(isSpawn(frog, frog.choices[1]!)).toBe(true);
    expect(isSpawn(hen, hen.choices[0]!)).toBe(false);
    expect(pondling(hen, hen.choices[0]!, 1.5)).toBeNull();
  });
  it("nòng nọc và ổ trứng nằm gọn trong bề ngang được cho, đáy chạm mặt bục", () => {
    const frog = quiz("Ếch con lúc nhỏ gọi là gì?", "tadpole", "egg");
    for (const c of frog.choices) {
      const thing = pondling(frog, c, 1.5)!;
      expect(Math.max(thing.size.x, thing.size.y, thing.size.z)).toBeLessThanOrEqual(1.501);
      expect(new THREE.Box3().setFromObject(thing.group).min.y).toBeCloseTo(0, 1);
    }
  });
});

describe("khay cộng trừ", () => {
  it("điện thoại: tổng nhỏ nằm trọn một hàng, không chẻ nhóm", () => {
    for (const counts of [[3, 2], [1, 4], [3, 3], [2, 2, 1], [6]]) expect(planTrays("slim", 3.45, counts, false)).toMatchObject({ rows: 1, lanes: false });
  });
  it("máy dọc, tổng lớn hơn: mỗi nhóm trọn một hàng trên khay riêng và vừa bề ngang", () => {
    for (const [layout, half] of [["slim", 3.45], ["tall", 4.2]] as const) {
      const p = planTrays(layout, half, [5, 4], false);
      expect(p).toMatchObject({ rows: 1, lanes: true });
      expect(p.cell * 5).toBeLessThanOrEqual(half * 2);
    }
  });
  it("máy ngang giữ hai hàng cho tổng lớn; phép trừ không tách khay", () => {
    expect(planTrays("wide", 4.9, [5, 5], false)).toMatchObject({ rows: 2, lanes: false });
    expect(planTrays("slim", 3.45, [8], true)).toMatchObject({ rows: 2, lanes: false });
  });
});
