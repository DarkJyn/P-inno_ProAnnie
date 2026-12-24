// @vitest-environment node
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import type { Beat } from "@proannie/edukit/stage";
import { clearest } from "@/world/desk/stages/nature";
import type { Slices } from "@/world/desk/stages/nature-air";
import { Workshop } from "@/world/desk/stages/nature-build";
import { askAfter, moodAt } from "@/world/desk/stages/nature-plan";

const beat = (...fx: string[]): Beat => ({ items: [], fx });

describe("chuyện mưa: hình không chậm hơn lời", () => {
  const story = [beat("sun_shine"), beat("evaporate"), beat("cloud_form"), beat("rain")];
  it("mây sẫm dần từ nhịp trước, tới nhịp mưa thì mưa rơi trong nửa giây", () => {
    expect(moodAt("coast", story, 2).mood.dark).toBe(0);
    const brewing = moodAt("coast", story, 3);
    expect(brewing.mood.dark).toBeGreaterThan(0.5);
    expect(brewing.mood.rain).toBe(0);
    const wet = moodAt("coast", story, 4);
    expect(wet.mood.rain).toBe(1);
    expect(wet.after.rain).toBeLessThanOrEqual(0.5);
  });
  it("mưa rơi ít nhất hai giây rồi mới hỏi", () => {
    const wet = moodAt("coast", story, 4);
    expect(askAfter(wet) - wet.after.rain!).toBeGreaterThanOrEqual(2);
    expect(askAfter(moodAt("coast", story, 1))).toBeLessThan(1);
  });
});

describe("vòng đời con ếch", () => {
  it("cùng một hình lặp lại là giai đoạn sau", () => {
    const life = ["egg", "tadpole", "tadpole", "frog", "frog"].map((prop): Beat => ({ items: [], fx: [], prop }));
    expect(life.map((_, i) => moodAt("pond", life, i + 1).actor?.kind)).toEqual(["spawn", "tadpole", "legs", "froglet", "frog"]);
  });
});

describe("chọn vật để khoanh", () => {
  const at = (id: string, x: number, correct = false) => ({ id, correct, at: [x, 0] as [number, number], r: [0.5, 0.5] as [number, number] });
  it("tối đa ba vật, luôn có đáp án đúng, bỏ vật chen sát", () => {
    const picked = clearest([at("a", 0), at("sát", 0.3), at("đúng", 3, true), at("xa", 6)]).map((c) => c.id);
    expect(picked).toEqual(["a", "đúng", "xa"]);
  });
  it("ba vật trở xuống thì giữ nguyên", () => expect(clearest([at("a", 0), at("b", 0.1, true)])).toHaveLength(2));
});

describe("dựng cảnh từng lát", () => {
  const room = () => {
    const root = new THREE.Group();
    const bench = new THREE.Group();
    root.add(bench);
    return { bench, shop: new Workshop(root, [{ group: bench, rise: true }]) };
  };
  it("không có máy vẽ vẫn dựng đủ rồi mới báo xong, vật mọc về đúng cỡ của nó", () => {
    const { bench, shop } = room();
    const house = new THREE.Group();
    house.scale.setScalar(1.15);
    function* work(): Slices<void> {
      bench.add(house);
      yield;
      bench.add(new THREE.Group());
    }
    let had = -1;
    shop.start(work(), () => (had = bench.children.length));
    shop.tick(0.04, false);
    expect(bench.children).toHaveLength(0);
    for (let i = 0; i < 60; i++) shop.tick(0.04, false);
    expect(had).toBe(2);
    expect(house.scale.x).toBeCloseTo(1.15);
  });
  it("rời cảnh giữa chừng thì vật đang chờ cũng được giải phóng và không báo xong", () => {
    const { bench, shop } = room();
    const geometry = new THREE.BufferGeometry();
    let freed = 0;
    let done = 0;
    geometry.addEventListener("dispose", () => freed++);
    function* work(): Slices<void> {
      bench.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial()));
      yield;
    }
    shop.start(work(), () => done++);
    shop.tick(0.04, false);
    shop.dispose();
    for (let i = 0; i < 40; i++) shop.tick(0.04, false);
    expect([freed, done]).toEqual([1, 0]);
  });
});
