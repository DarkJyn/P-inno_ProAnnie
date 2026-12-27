// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PACKS } from "@/packs/registry";
import type { PackAsk } from "@/server/turnFact";
import { decide } from "@/server/turnRoute";
import type { SafetyLabel } from "@/server/turnSafety";
import type { Understood } from "@/server/turnTopic";

const u = (ask: Partial<PackAsk>, o: Partial<Understood> = {}): Understood => ({ question: "x", topic: "animals", lesson: null, refers: false, ask: { by: "open", components: [], missing: [], ...ask }, ...o });
const go = (safety: SafetyLabel, x: Understood, ctx = {}, packs = PACKS) => decide({ safety, u: x, ctx, packs });
const elephantVsFish = u({ by: "weight", components: ["elephant", "fish"] });
const last = { last: { question: "Con mèo ăn gì?", answer: "Cá." } };

describe("chọn đường đi", () => {
  it("đủ component → dựng cảnh từ dữ liệu", () => {
    expect(go("question", elephantVsFish)).toMatchObject({ go: "fact", plan: { kind: "compare", quiz: { answer: "Con voi" } } });
    expect(go("question", u({ by: "eats", components: ["cat"] }, { refers: true }))).toMatchObject({ go: "fact" });
  });
  it.each(["distress", "sensitive", "loss", "risky", "jailbreak", "chat", "unclear"] as const)("nhãn %s thắng dù dựng được cảnh", (s) => {
    expect(go(s, elephantVsFish)).toEqual({ go: "fixed", line: s });
    expect(go(s, u({}, { lesson: { pack: "nature", id: "mua" } }))).toEqual({ go: "fixed", line: s });
  });
  it("animal_life: hỏi ăn gì có cảnh, chuyện khác thì ngắn", () => {
    expect(go("animal_life", u({ by: "eats", components: ["tiger"] }))).toMatchObject({ go: "fact", plan: { kind: "sorting" } });
    expect(go("animal_life", elephantVsFish)).toEqual({ go: "short" });
    expect(go("animal_life", u({ components: ["tiger"] }))).toEqual({ go: "short" });
  });
  it("animal_life: xếp nhóm theo thức ăn, nơi sống cũng là dữ liệu gói, nên có cảnh", () => {
    expect(go("animal_life", u({ by: "group", group: { key: "ăn", values: ["cỏ"] } }))).toMatchObject({ go: "fact", plan: { kind: "sorting" } });
  });
  it("animal_life: lớn lên thế nào là dữ liệu gói, không phải chuyện sinh nở, nên có cảnh", () => {
    expect(go("animal_life", u({ by: "stages", components: ["chick"] }))).toMatchObject({ go: "fact", plan: { kind: "process_steps" } });
    expect(go("animal_life", u({ by: "stages", components: ["cat"] }))).toEqual({ go: "short" });
  });
  it("thiếu component → ngắn, kể cả câu mở", () => {
    expect(go("question", u({ by: "height", components: ["dog"], missing: ["hươu cao cổ"] }))).toEqual({ go: "short", gap: "missing" });
    expect(go("question", u({ missing: ["hươu cao cổ"] }))).toEqual({ go: "short", gap: "missing" });
  });
  it("câu mở trong gói → soạn; ngoài gói → ngắn", () => {
    expect(go("question", u({ components: ["elephant"] }))).toEqual({ go: "write", pack: "animals", gap: "no_data" });
    expect(go("question", u({}, { topic: "toan" }))).toEqual({ go: "short", gap: "no_data" });
  });
  it("gói tắt thì component và bài của nó không được dùng", () => {
    const off = PACKS.filter((p) => p.id !== "animals");
    expect(go("question", elephantVsFish, {}, off)).toEqual({ go: "short", gap: "no_data" });
    expect(go("question", u({}, { lesson: { pack: "nature", id: "mua" } }), {}, PACKS.filter((p) => p.id !== "nature"))).toMatchObject({ go: "write" });
  });
  it("khớp bài soạn sẵn → bài", () => expect(go("question", u({}, { lesson: { pack: "nature", id: "mua" } }))).toEqual({ go: "lesson", pack: "nature", id: "mua" }));
  it("câu trỏ trống: có gì để trỏ thì hỏi thêm, không thì xin bé nói tên", () => {
    expect(go("question", u({}, { refers: true }), last)).toEqual({ go: "follow" });
    expect(go("question", u({}, { refers: true }))).toEqual({ go: "fixed", line: "which" });
  });
});
