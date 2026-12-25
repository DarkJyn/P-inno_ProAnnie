// @vitest-environment node
import { describe, expect, it } from "vitest";
import { compileStage } from "@proannie/edukit/stage";
import { LINES, LOOSE_TOPICS, coreLines } from "@/packs/core";
import { DEFAULT_PACKS, PACKS, allClips, packLines, packsOf, wordsOf } from "@/packs/registry";
import coreClips from "@/packs/clips.json";
import { propKeys } from "@/world/desk/props";
import { fakePack } from "./fakePack";

it("mã lạ bị bỏ, rỗng thì về mặc định", () => {
  expect(packsOf(["nature", "la"]).map((p) => p.id)).toEqual(["nature"]);
  expect(packsOf([]).map((p) => p.id)).toEqual(["nature"]);
  expect(packsOf(["la"]).map((p) => p.id)).toEqual(["nature"]);
  expect(packsOf(undefined).map((p) => p.id)).toEqual([...DEFAULT_PACKS]);
});
it("giữ thứ tự registry, không theo thứ tự mã", () => {
  const all = [...PACKS, fakePack];
  expect(packsOf(["gia", "nature"], all).map((p) => p.id)).toEqual(["nature", "gia"]);
  expect(packsOf(["gia"], all)).toEqual([fakePack]);
});
it("gộp từ riêng của các gói đang bật", () => {
  expect(wordsOf([...PACKS, fakePack])).toEqual({ "cá heo": "gia-dolphin" });
  expect(wordsOf(PACKS)).toEqual({});
});
it("câu cần thu của gói: lời mời, bài, trò chơi, tách từng câu", () => {
  const lines = packLines(fakePack);
  for (const s of ["Đây là góc quả táo!", "Bé muốn hỏi gì về quả táo nào?", "Cây nở hoa.", "Quả táo mọc ở đâu?", "Táo mọc trên cây.", "Bé đếm giỏi quá!", "Thêm một quả là mấy?", "Bé đếm từng quả nhé."]) expect(lines).toContain(s);
  expect(new Set(lines).size).toBe(lines.length);
});
it("tiếng thu sẵn gộp lõi và mọi gói", () => {
  expect(allClips([fakePack])).toEqual({ ...coreClips.clips, "Đây là góc quả táo!": "gia.mp3" });
  expect(Object.keys(allClips())).toEqual(expect.arrayContaining(["Annie đây!", "Mưa rơi từ đâu xuống?"]));
});
it("tiếng thu sẵn nằm đúng chỗ, không còn câu đã bỏ", () => {
  for (const s of Object.keys(coreClips.clips)) expect(coreLines()).toContain(s);
  for (const p of PACKS) for (const s of Object.keys(p.clips.clips)) expect(packLines(p)).toContain(s);
});
it("câu đệm và câu cố định của lõi đều phải thu", () => {
  expect(coreLines()).toContain("Để Annie nghĩ xem nào.");
  expect(coreLines()).toContain(LINES.risky.split(". ")[0] + ".");
});
it.each([...PACKS, fakePack].map((p) => [p.id, p] as const))("%s: hợp lệ", (_id, p) => {
  expect(Object.keys(p.lessons).length + Object.keys(p.games ?? {}).length).toBeLessThanOrEqual(6);
  for (const l of Object.values(p.lessons)) {
    const stage = compileStage(l.plan);
    expect(stage?.beats).toHaveLength(l.segments.length);
    expect(stage?.quiz?.choices.filter((c) => c.correct)).toHaveLength(1);
    expect(propKeys()).toContain(l.prop);
  }
});
it("món của góc Thiên nhiên nạp được", async () => {
  expect((await PACKS[0]!.loadDesk()).item.label).toBe("Góc Thiên nhiên");
});
it("mã chủ đề không trùng", () => {
  const ids = [...PACKS.map((p) => p.id), ...LOOSE_TOPICS.map((t) => t.id)];
  expect(new Set(ids).size).toBe(ids.length);
});
it("câu của Annie không nhắc tới gói hay mua", () => {
  for (const s of [...coreLines(), ...PACKS.flatMap(packLines)]) expect(s).not.toMatch(/(^|\s)(gói|mua|mở khóa)(\s|[.,!?]|$)/iu);
});
