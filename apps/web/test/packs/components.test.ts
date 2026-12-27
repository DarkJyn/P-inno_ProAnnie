// @vitest-environment node
/** Dữ liệu component của các gói: mọi khóa trỏ tới thứ có thật, tên không mơ hồ, thức ăn không nhạy cảm. */
import { describe, expect, it } from "vitest";
import { propOf } from "@proannie/edukit/stage";
import { PACKS, componentsOf, packsOf, wordsOf } from "@/packs/registry";
import { propKeys } from "@/world/desk/props";
import { fakePack } from "./fakePack";

const packs = PACKS.map((p) => [p.id, p] as const);
const EDIBLE = ["grass", "leaf", "carrot", "corn", "banana", "fish", "worm", "caterpillar"];
const AMOUNTS = ["weightKg", "heightCm", "lengthCm", "speedKmh"];

it("bật sẵn ba gói", () => expect(packsOf(undefined).map((p) => p.id)).toEqual(["nature", "animals", "vehicles"]));

describe.each(packs)("%s", (_id, p) => {
  const all = Object.entries(p.components);
  it("có component, mọi mô hình có thật, mã là khóa mô hình", () => {
    expect(all.length).toBeGreaterThan(0);
    for (const [key, c] of all) {
      expect(propKeys(), key).toContain(c.prop);
      expect(c.prop).toBe(key);
    }
  });
  it("từ điển lõi hiểu đúng mọi tên", () => {
    for (const [key, c] of all) for (const n of c.names) expect(propOf(n), n).toBe(key);
  });
  it("số đo dương, đúng loại", () => {
    for (const [key, c] of all) for (const [k, v] of Object.entries(c.amounts ?? {})) {
      expect(AMOUNTS, key).toContain(k);
      expect(v, key).toBeGreaterThan(0);
    }
  });
  it("eats và stages trỏ tới vật có thật", () => {
    for (const [, c] of all) {
      for (const e of c.eats ?? []) expect(propKeys()).toContain(propOf(e));
      for (const s of c.stages ?? []) expect(Object.keys(p.components)).toContain(s);
    }
  });
  it("mỗi nhóm có ít nhất hai giá trị để đối chiếu", () => {
    const values: Record<string, Set<string>> = {};
    for (const [, c] of all) for (const [k, vs] of Object.entries(c.groups ?? {})) for (const v of vs) (values[k] ??= new Set()).add(v);
    for (const [k, vs] of Object.entries(values)) expect(vs.size, k).toBeGreaterThan(1);
  });
});

it("không tên nào thuộc hai component", () => {
  const names = PACKS.flatMap((p) => Object.values(p.components).flatMap((c) => c.names));
  expect(new Set(names).size).toBe(names.length);
});
it("con vật chỉ được chiếu cạnh thức ăn không nhạy cảm; con ăn thịt không có danh sách", () => {
  for (const c of Object.values(componentsOf(PACKS))) {
    for (const e of c.eats ?? []) expect(EDIBLE, c.names[0]).toContain(propOf(e));
    if (c.groups?.["ăn"]?.includes("thịt")) expect(c.eats, c.names[0]).toBeUndefined();
  }
});
it("component nhớ gói của mình; trùng mã giữa hai gói thì báo lỗi", () => {
  expect(componentsOf(PACKS).elephant).toMatchObject({ pack: "animals", names: expect.arrayContaining(["con voi"]) });
  expect(componentsOf(PACKS).plane?.pack).toBe("vehicles");
  expect(() => componentsOf([fakePack, { ...fakePack, id: "gia2" }])).toThrow(/apple/);
});
it("từ riêng sinh ra từ tên component", () => expect(wordsOf([fakePack])).toMatchObject({ "cá heo": "gia-dolphin", "quả táo": "apple" }));
it("tám câu mốc có đủ dữ liệu", () => {
  const c = componentsOf(PACKS);
  expect(c.elephant!.amounts!.weightKg!).toBeGreaterThan(c.fish!.amounts!.weightKg!);
  expect(c.rabbit!.amounts!.speedKmh!).toBeGreaterThan(c.turtle!.amounts!.speedKmh!);
  expect(c.plane!.amounts!.speedKmh!).toBeGreaterThan(c.car!.amounts!.speedKmh!);
  expect(c.cat!.eats).toEqual(["cá"]);
  expect(c.tiger!.groups!["ăn"]).toEqual(["thịt"]);
  expect(c.chicken!.stages).toEqual(["egg", "chick", "chicken"]);
});
it("không ghi số chân cho mô hình không nhìn thấy chân", () => {
  const c = componentsOf(PACKS);
  for (const k of ["horse", "buffalo", "duck", "butterfly", "fish", "snake"]) expect(c[k]!.counts, k).toBeUndefined();
  expect(c.elephant!.counts).toEqual({ chân: 4 });
});
