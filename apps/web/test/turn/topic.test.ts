// @vitest-environment node
/** Model đọc hiểu; code không tin mã bịa, không tin con bé không nhắc. */
import { describe, expect, it, vi } from "vitest";
import { PACKS } from "@/packs/registry";
import type { Ask } from "@/server/turnAsk";
import { mentioned, understand } from "@/server/turnTopic";

const nothing = { topic: "animals", lesson: "none", refers: false, by: "open", components: [], missing: [], group_key: "", group_values: [], count: "" };
const model = (o: object, ok = true) => vi.fn<Ask>(async (a) => ({ json: a.step === "verify" ? { ok } : { ...nothing, ...o }, usd: 0 }));
const read = (text: string, o: object, ctx = {}, packs = PACKS) => understand(text, ctx, packs, model(o));

describe("vật bé nhắc", () => {
  it("bỏ mã bịa và con bé không nhắc", async () => {
    expect((await read("con voi với con cá con nào nặng hơn", { by: "weight", components: ["elephant", "dragon", "cat", "fish"] })).ask).toEqual({ by: "weight", components: ["elephant", "fish"], missing: [] });
  });
  it("model thay hươu cao cổ bằng con ngựa: bỏ con ngựa và ghi là thiếu", async () => {
    const { ask } = await read("hươu cao cổ với con chó con nào cao hơn", { by: "height", components: ["horse", "dog"] });
    expect(ask.components).toEqual(["dog"]);
    expect(ask.missing).toHaveLength(1);
  });
  it.each([
    ["cá voi nặng hơn voi không", ["whale", "elephant"], ["whale", "elephant"]],
    ["cá voi ăn gì", ["fish"], []],
    ["gà con lớn lên thành gì", ["chick"], ["chick"]],
    ["Con GÀ lớn lên sao", ["chicken"], ["chicken"]],
    ["gà với vịt con nào to hơn", ["chicken", "duck"], ["chicken", "duck"]],
    ["gà con ăn gì", ["chicken"], []],
    ["sao voi cao thế", ["elephant"], ["elephant"]],
    ["có vòi rồng không", ["elephant"], []],
  ])("%s: %j → %j", async (text, components, want) => expect((await read(text, { components })).ask.components).toEqual(want));
  it("tên trống chỉ hiểu trong lời bé: trong lời Annie, bò, rắn, sâu có nghĩa khác", () => {
    expect([...mentioned("Rùa bò chậm trên đất rắn, chui xuống hang sâu", PACKS)]).toEqual(["turtle"]);
    expect([...mentioned("gà với bò", PACKS, true)].sort()).toEqual(["chicken", "cow"]);
  });
  it("câu trỏ trống được hiểu theo câu vừa trả lời hoặc cảnh đang chiếu; không trỏ thì không", async () => {
    const last = { last: { question: "Con mèo có râu để làm gì?", answer: "Để dò đường." } };
    expect((await read("nó ăn gì", { refers: true, by: "eats", components: ["cat"] }, last)).ask.components).toEqual(["cat"]);
    expect((await read("còn nó nặng không", { refers: true, components: ["elephant"] }, { scene: { topic: "Con voi với con cá", steps: [] } })).ask.components).toEqual(["elephant"]);
    expect((await read("sao trời xanh", { refers: false, components: ["cat"] }, last)).ask.components).toEqual([]);
  });
  it("model ghi nhầm vật đã có, hoặc bộ phận của vật, vào missing thì sửa lại", async () => {
    expect((await read("con voi với con cá con nào nặng hơn", { by: "weight", components: ["elephant"], missing: ["con cá"] })).ask).toMatchObject({ components: ["elephant", "fish"], missing: [] });
    expect((await read("con voi có mấy chân", { by: "count", components: ["elephant"], missing: ["chân"], count: "chân" })).ask).toMatchObject({ missing: [], count: "chân" });
  });
});

describe("nhóm, bài soạn sẵn, gói", () => {
  it("model ghi cả cụm \"biết bay\" thì vẫn hiểu", async () => {
    expect((await read("con nào biết bay con nào biết bơi", { by: "group", group_key: "biết", group_values: ["biết bay", "Bơi"] })).ask.group).toEqual({ key: "biết", values: ["bay", "bơi"] });
    expect((await read("con nào biết bay", { by: "group", group_key: "", group_values: ["bay"] })).ask.group).toEqual({ key: "biết", values: ["bay"] });
  });
  it("nhóm lạ bị bỏ, giá trị lạ bị bỏ", async () => {
    expect((await read("con nào biết bay", { by: "group", group_key: "biết", group_values: ["bay", "hát"] })).ask.group).toEqual({ key: "biết", values: ["bay"] });
    expect((await read("con nào biết hát", { by: "group", group_key: "sở thích", group_values: ["hát"] })).ask.group).toBeUndefined();
  });
  it("bài khớp phải soát lại; soát trượt thì coi như không có bài", async () => {
    const mua = { topic: "nature", lesson: "nature/mua" };
    expect((await understand("sao ông trời khóc", {}, PACKS, model(mua))).lesson).toEqual({ pack: "nature", id: "mua" });
    expect((await understand("sao mưa làm đường trơn", {}, PACKS, model(mua, false))).lesson).toBeNull();
    expect((await understand("sao mưa", {}, PACKS, model({ lesson: "nature/khong_co" }))).lesson).toBeNull();
  });
  it("gói tắt: model không thấy component của nó, trả về cũng bị bỏ", async () => {
    const ask = model({ topic: "animals", components: ["elephant"] });
    const u = await understand("con voi có vòi", {}, PACKS.filter((p) => p.id !== "animals"), ask);
    expect(ask.mock.calls[0]![0].system).not.toContain("elephant");
    expect(u.ask.components).toEqual([]);
    expect(u.topic).toBe("khac");
  });
  it("model trả rác thì ném lỗi", async () => {
    await expect(understand("x", {}, PACKS, vi.fn(async () => ({ json: null, usd: 0 })))).rejects.toThrow();
  });
});
